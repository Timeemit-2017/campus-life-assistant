const unsupported = '当前环境不支持本机识图，请用系统相册提取文字后粘贴。'

// OCR often returns separate fragments for each column. Keep their reading order.
export function screenshotRows(fragments) {
  const lines = []
  for (const item of fragments.slice().sort((a, b) => a.y - b.y)) {
    const previous = lines[lines.length - 1]
    if (previous && item.y - previous.y <= previous.height * 0.55) previous.cells.push(item)
    else lines.push({ y: item.y, height: item.height, cells: [item] })
  }
  return lines.map(line => line.cells.sort((a, b) => a.x - b.x)
    .map(cell => cell.text.trim()).filter(Boolean).join('\t')).join('\n').trim()
    .replace(/(\d)[一–—](?=\d)/g, '$1-')
    .replace(/(\d)：(?=\d)/g, '$1:')
    .replace(/(\d)．(?=\d)/g, '$1.')
}

// #ifdef H5
function pickImage() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/jpeg,image/png'
    input.oncancel = () => reject(Object.assign(new Error('已取消'), { code: 'CANCELLED' }))
    input.onchange = () => input.files[0] ? resolve(input.files[0]) : input.oncancel()
    input.click()
  })
}

async function detect(file) {
  const bitmap = await createImageBitmap(file)
  try {
    const fragments = await new window.TextDetector().detect(bitmap)
    return fragments.map(({ rawValue, boundingBox }) => ({ ...boundingBox.toJSON(), text: rawValue }))
  } finally {
    bitmap.close()
  }
}

async function windowsOcr(file) {
  const response = await fetch('/__local-ocr', {
    method: 'POST', body: file, mode: 'same-origin', redirect: 'error', credentials: 'omit'
  })
  if (response.status === 429) throw new Error('正在识别其他截图，稍后再试。')
  if (response.status === 422) throw new Error('识别失败，请裁剪截图并检查 Windows 中文识别语言。')
  if (!response.ok) throw new Error(unsupported)
  return response.json()
}
// #endif

export async function readScreenshotText() {
  // #ifdef H5
  if (typeof window !== 'undefined') {
    const local = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    const native = typeof window.TextDetector === 'function'
    if (!native && !local) throw new Error(unsupported)
    const file = await pickImage()
    if (file.size > 8 * 1024 * 1024) throw new Error('截图超过 8 MB，请裁剪后再试。')
    let fragments = []
    if (native) {
      try { fragments = await detect(file) }
      catch { if (!local) throw new Error(unsupported) }
    }
    if (!fragments.length && local) fragments = await windowsOcr(file)
    const text = screenshotRows(fragments)
    if (!text) throw new Error('未识别到文字，请裁剪后重试或粘贴识别结果。')
    return text
  }
  // #endif
  throw new Error(unsupported)
}
