// The upstream minified ESM distribution avoids pako's C-style #ifdef comments,
// which uni-app otherwise mistakes for its own platform compilation directives.
import { PDFDocument } from 'pdf-lib/dist/pdf-lib.esm.min.js'
import { RESUME_PAGE } from './resumeDocument.js'

/** Render one page at a time so a long resume never requires all canvas bitmaps in memory. */
export async function createResumeImagePdf(pages, renderPageImage) {
  const pdf = await PDFDocument.create()
  for (const page of pages) {
    const image = await pdf.embedPng(await renderPageImage(page))
    const pdfPage = pdf.addPage([595.28, 841.89])
    pdfPage.drawImage(image, { x: 0, y: 0, width: 595.28, height: 841.89 })
  }
  return pdf.save()
}

function fsCall(manager, method, options) {
  return new Promise((resolve, reject) =>
    manager[method]({ ...options, success: resolve, fail: reject })
  )
}
export async function exportMiniProgramPdf(snapshot, canvasId, component) {
  if (!snapshot.some((page) => page.items.length)) throw new Error('请先填写简历内容')
  const manager = uni.getFileSystemManager()
  const outputDirectory = wx.env.USER_DATA_PATH
  let photoPath = ''
  try {
    const photo = snapshot.flatMap((page) => page.items).find((item) => item.kind === 'image')
    if (photo) {
      const match = photo.source.match(/^data:image\/(png|jpeg);base64,([\s\S]+)$/)
      photoPath = `${outputDirectory}/resume-photo-${Date.now()}.${match[1] === 'jpeg' ? 'jpg' : 'png'}`
      await fsCall(manager, 'writeFile', {
        filePath: photoPath,
        data: match[2],
        encoding: 'base64'
      })
    }
    const bytes = await createResumeImagePdf(snapshot, async (page) => {
      const context = uni.createCanvasContext(canvasId, component)
      context.setFillStyle('#ffffff')
      context.fillRect(0, 0, RESUME_PAGE.width, RESUME_PAGE.height)
      for (const item of page.items) {
        if (item.kind === 'rule') {
          context.setFillStyle(item.color)
          context.fillRect(item.x, item.y, item.width, item.height)
        } else if (item.kind === 'image') {
          const info = await new Promise((resolve, reject) =>
            uni.getImageInfo({ src: photoPath, success: resolve, fail: reject })
          )
          const cropSize = Math.min(info.width, info.height)
          context.save()
          context.beginPath()
          context.arc(
            item.x + item.width / 2,
            item.y + item.height / 2,
            item.width / 2,
            0,
            Math.PI * 2
          )
          context.clip()
          context.drawImage(
            photoPath,
            (info.width - cropSize) / 2,
            (info.height - cropSize) / 2,
            cropSize,
            cropSize,
            item.x,
            item.y,
            item.width,
            item.height
          )
          context.restore()
        } else {
          context.setFillStyle(item.color)
          context.font = `${item.weight >= 600 ? 'bold ' : ''}${item.size}px ${page.template === 'serif' ? 'serif' : 'sans-serif'}`
          context.setTextBaseline('top')
          context.setTextAlign(item.align)
          context.fillText(
            item.text,
            item.align === 'center' ? item.x + item.width / 2 : item.x,
            item.y + (item.textOffset || 0) + item.size * 0.25
          )
        }
      }
      await new Promise((resolve) => context.draw(false, resolve))
      const imageFile = await new Promise((resolve, reject) =>
        uni.canvasToTempFilePath(
          {
            canvasId,
            x: 0,
            y: 0,
            width: RESUME_PAGE.width,
            height: RESUME_PAGE.height,
            destWidth: RESUME_PAGE.width * 2,
            destHeight: RESUME_PAGE.height * 2,
            fileType: 'png',
            success: resolve,
            fail: reject
          },
          component
        )
      )
      const imageData = await fsCall(manager, 'readFile', { filePath: imageFile.tempFilePath })
      return new Uint8Array(imageData.data)
    })
    const path = `${outputDirectory}/resume-${Date.now()}.pdf`
    await fsCall(manager, 'writeFile', {
      filePath: path,
      data: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    })
    try {
      await new Promise((resolve, reject) =>
        uni.openDocument({
          filePath: path,
          fileType: 'pdf',
          showMenu: true,
          success: resolve,
          fail: reject
        })
      )
    } catch {
      throw new Error('PDF 已生成，但未能打开预览，请重试导出')
    }
    return { status: 'opened', path, pageCount: snapshot.length }
  } catch (error) {
    throw new Error(error.message || '导出失败，请检查微信存储空间后重试')
  } finally {
    if (photoPath) manager.unlink({ filePath: photoPath, fail: () => {} })
  }
}
