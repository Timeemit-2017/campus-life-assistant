import { RESUME_PAGE } from './resumeDocument.js'

const A4_WIDTH = 595.28
const A4_HEIGHT = 841.89
const PAGE_PIXEL_WIDTH = RESUME_PAGE.width * 2
const PAGE_PIXEL_HEIGHT = RESUME_PAGE.height * 2

const ascii = (value) => {
  const out = new Uint8Array(value.length)
  for (let i = 0; i < value.length; i += 1) out[i] = value.charCodeAt(i) & 0xff
  return out
}

const concatBytes = (parts) => {
  let total = 0
  for (const part of parts) total += part.length
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

/** Build a minimal PDF containing one DCT/JPEG image per page. */
function buildImagePdf(jpegPages) {
  const objects = []
  const pageIds = jpegPages.map((_, index) => 3 + index * 3)
  objects[1] = ascii('<< /Type /Catalog /Pages 2 0 R >>')
  objects[2] = ascii(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${jpegPages.length} >>`
  )
  jpegPages.forEach((jpeg, index) => {
    const pageId = 3 + index * 3
    const contentId = pageId + 1
    const imageId = pageId + 2
    const content = ascii(`q\n${A4_WIDTH} 0 0 ${A4_HEIGHT} 0 0 cm\n/Im0 Do\nQ`)
    objects[pageId] = ascii(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_WIDTH} ${A4_HEIGHT}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`
    )
    objects[contentId] = concatBytes([
      ascii(`<< /Length ${content.length} >>\nstream\n`),
      content,
      ascii('\nendstream')
    ])
    objects[imageId] = concatBytes([
      ascii(
        `<< /Type /XObject /Subtype /Image /Width ${PAGE_PIXEL_WIDTH} /Height ${PAGE_PIXEL_HEIGHT} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`
      ),
      jpeg,
      ascii('\nendstream')
    ])
  })

  const chunks = []
  let offset = 0
  const push = (bytes) => {
    chunks.push(bytes)
    offset += bytes.length
  }
  push(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]))
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))
  const offsets = [0]
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = offset
    push(ascii(`${id} 0 obj\n`))
    push(objects[id])
    push(ascii('\nendobj\n'))
  }
  const xrefOffset = offset
  push(ascii(`xref\n0 ${objects.length}\n`))
  push(ascii('0000000000 65535 f \n'))
  for (let id = 1; id < objects.length; id += 1) {
    push(ascii(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`))
  }
  push(
    ascii(
      `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
    )
  )
  return concatBytes(chunks)
}

/** Render one page at a time so a long resume never requires all canvas bitmaps in memory. */
export async function createResumeImagePdf(pages, renderPageImage) {
  const jpegPages = []
  for (const page of pages) {
    jpegPages.push(await renderPageImage(page))
  }
  return buildImagePdf(jpegPages)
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
            destWidth: PAGE_PIXEL_WIDTH,
            destHeight: PAGE_PIXEL_HEIGHT,
            fileType: 'jpg',
            quality: 0.92,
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
