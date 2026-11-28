export async function readResumePhoto(result) {
  const path = result.tempFilePaths[0]
  let dataUrl = ''
  // #ifdef H5
  const blob = await (await fetch(path)).blob()
  if (!['image/jpeg', 'image/png'].includes(blob.type))
    throw new Error('请选择 JPG 或 PNG 格式的照片')
  if (blob.size > 500 * 1024) throw new Error('请选择 500 KB 以内的照片')
  dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('照片读取失败，请重试'))
    reader.readAsDataURL(blob)
  })
  // #endif
  // #ifdef MP-WEIXIN
  const info = await new Promise((resolve, reject) =>
    uni.getImageInfo({ src: path, success: resolve, fail: reject })
  )
  if (!['jpeg', 'jpg', 'png'].includes(info.type)) throw new Error('请选择 JPG 或 PNG 格式的照片')
  const file = result.tempFiles?.[0]
  if (file?.size > 500 * 1024) throw new Error('请选择 500 KB 以内的照片')
  const base64 = await new Promise((resolve, reject) =>
    uni.getFileSystemManager().readFile({
      filePath: path,
      encoding: 'base64',
      success: (res) => resolve(res.data),
      fail: reject
    })
  )
  dataUrl = `data:image/${info.type === 'png' ? 'png' : 'jpeg'};base64,${base64}`
  // #endif
  if (!dataUrl) throw new Error('当前平台暂不支持添加照片')

  return dataUrl
}
