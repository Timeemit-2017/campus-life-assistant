export const RESUME_TEMPLATES = [
  { id: 'blue', name: '蓝线经典', desc: '实习 / 校招' },
  { id: 'serif', name: '书页宋体', desc: '通用 / 学术' },
  { id: 'centered', name: '中轴横线', desc: '可选照片' }
]

export function resolveResumeTemplate(value) {
  return RESUME_TEMPLATES.some((template) => template.id === value) ? value : 'blue'
}

export function safeResumePhoto(value) {
  if (typeof value !== 'string') return ''
  return /^data:image\/(?:png|jpeg);base64,[a-zA-Z0-9+/=\s]+$/.test(value) ? value : ''
}

// Original renderer inspired by DrawOffer's MIT-licensed resume template previews.
// Attribution and upstream MIT notices are kept in src/static/licenses/.
export const RESUME_PAGE = Object.freeze({ width: 794, height: 1123, margin: 54 })
const BODY_SIZE = 14
const LINE_HEIGHT = 23
const CONTENT_BOTTOM = RESUME_PAGE.height - RESUME_PAGE.margin
const CONTENT_WIDTH = RESUME_PAGE.width - 2 * RESUME_PAGE.margin
const SANS = 'Arial, "Microsoft YaHei", "PingFang SC", sans-serif'
const SERIF = '"Songti SC", SimSun, "Noto Serif CJK SC", serif'
const SECTION_FIELDS = [
  ['summary', '核心技能与优势'],
  ['education', '教育背景'],
  ['experience', '项目 / 实习经历'],
  ['campusExperience', '校园经历'],
  ['awards', '荣誉与证书'],
  ['portfolio', '作品与链接']
]

function normalizeText(value) {
  return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : ''
}

// Used on platforms without font metrics. Slightly generous widths prevent clipped CJK text.
export function estimateResumeTextWidth(value, size = BODY_SIZE) {
  return Array.from(value).reduce((width, character) => {
    if (/\s/.test(character)) return width + size * 0.34
    if (/[ilI.,:;'!|]/.test(character)) return width + size * 0.34
    if (/[MW@#%&]/.test(character)) return width + size * 0.96
    return width + size * (character.codePointAt(0) < 256 ? 0.66 : 1.04)
  }, 0)
}

export function wrapResumeText(
  value,
  width,
  size,
  measure = estimateResumeTextWidth,
  weight = 400,
  font = SANS
) {
  const result = []
  for (const paragraph of String(value).split('\n')) {
    if (!paragraph) {
      result.push('')
      continue
    }
    let line = ''
    for (const character of Array.from(paragraph)) {
      if (line && measure(line + character, size, weight, font) > width) {
        result.push(line)
        line = ''
      }
      line += character
    }
    result.push(line)
  }
  return result
}

/** Shared page geometry keeps the on-screen preview, browser print, and MP PDF in sync. */
export function buildResumePages(profile = {}, templateId = 'blue', options = {}) {
  const template = resolveResumeTemplate(templateId)
  const font = template === 'serif' ? SERIF : SANS
  const accent = template === 'blue' ? '#28628b' : template === 'serif' ? '#262626' : '#526477'
  const measure = options.measureText || estimateResumeTextWidth
  const pages = [{ items: [] }]
  let page = pages[0]
  let y = RESUME_PAGE.margin
  const nextPage = () => {
    page = { items: [] }
    pages.push(page)
    y = RESUME_PAGE.margin
  }
  const ensureSpace = (height) => {
    if (y + height > CONTENT_BOTTOM) nextPage()
  }
  const text = (value, size, height, extra = {}) => {
    ensureSpace(height)
    page.items.push({
      kind: 'text',
      text: value,
      x: RESUME_PAGE.margin,
      y,
      width: CONTENT_WIDTH,
      height,
      size,
      weight: 400,
      color: '#27313b',
      font,
      align: 'left',
      ...extra
    })
    y += height
  }
  const rule = (x, lineY, width, thickness = 1, color = accent) =>
    page.items.push({ kind: 'rule', x, y: lineY, width, height: thickness, color })
  const header = (value, size, height, extra = {}) => {
    for (const line of wrapResumeText(
      value,
      CONTENT_WIDTH,
      size,
      measure,
      extra.weight || 400,
      font
    )) {
      text(line, size, height, { align: 'center', ...extra })
    }
  }
  const photo = template === 'centered' ? safeResumePhoto(profile.photo) : ''
  if (photo) {
    page.items.push({
      kind: 'image',
      source: photo,
      x: (RESUME_PAGE.width - 80) / 2,
      y,
      width: 80,
      height: 80
    })
    y += 96
  }
  if (normalizeText(profile.fullName))
    header(normalizeText(profile.fullName), 32, 45, { weight: 700, color: accent })
  if (normalizeText(profile.targetRole)) header(normalizeText(profile.targetRole), 16, 27)
  const contact = ['phone', 'email', 'city']
    .map((key) => normalizeText(profile[key]))
    .filter(Boolean)
    .join('  ·  ')
  if (contact) header(contact, 12, 23, { color: '#525e68' })
  if (page.items.length) y += 15

  function sectionHeading(title, continued = false) {
    const label = title + (continued ? '（续）' : '')
    const size = 16
    const headingHeight = template === 'serif' ? 37 : 33
    ensureSpace(headingHeight + LINE_HEIGHT)
    if (template === 'serif') {
      rule(RESUME_PAGE.margin, y, CONTENT_WIDTH)
      rule(RESUME_PAGE.margin, y + 3, CONTENT_WIDTH)
      text(label, size, headingHeight, {
        align: 'center',
        color: accent,
        weight: 700,
        textOffset: 7
      })
      rule(RESUME_PAGE.margin, y - 5, CONTENT_WIDTH)
    } else if (template === 'centered') {
      const labelWidth = measure(label, size, 700, font) + 28
      const ruleWidth = (CONTENT_WIDTH - labelWidth) / 2
      rule(RESUME_PAGE.margin, y + 11, ruleWidth, 1, '#9baaba')
      rule(RESUME_PAGE.width - RESUME_PAGE.margin - ruleWidth, y + 11, ruleWidth, 1, '#9baaba')
      text(label, size, headingHeight, { align: 'center', color: accent, weight: 700 })
    } else {
      const labelWidth = measure(label, size, 500, font) + 17
      rule(RESUME_PAGE.margin + labelWidth, y + 12, CONTENT_WIDTH - labelWidth, 1, '#7e9db7')
      text(label, size, headingHeight, { color: accent, weight: 500 })
    }
  }

  for (const [key, title] of SECTION_FIELDS) {
    const value = normalizeText(profile[key])
    if (!value) continue
    sectionHeading(title)
    const lines = wrapResumeText(value, CONTENT_WIDTH, BODY_SIZE, measure, 400, font)
    for (const line of lines) {
      if (y + LINE_HEIGHT > CONTENT_BOTTOM) {
        nextPage()
        sectionHeading(title, true)
      }
      text(line, BODY_SIZE, LINE_HEIGHT, { sectionKey: key })
    }
    y += 18
  }
  return pages.map((item, index) => ({ ...item, number: index + 1, template, font }))
}

export function escapeResumeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]
  )
}

function renderPrintItem(item) {
  const geometry = [
    `left:${item.x}px`,
    `top:${item.y}px`,
    `width:${item.width}px`,
    `height:${item.height}px`
  ].join(';')

  if (item.kind === 'rule') {
    return `<div class="rule" style="${geometry};background:${item.color}"></div>`
  }
  if (item.kind === 'image') {
    const source = escapeResumeHtml(safeResumePhoto(item.source))
    return `<img class="photo" alt="个人照片" src="${source}" style="${geometry}"/>`
  }

  const style = [
    geometry,
    `font-size:${item.size}px`,
    `font-weight:${item.weight}`,
    `font-family:${escapeResumeHtml(item.font)}`,
    `color:${item.color}`,
    `text-align:${item.align}`,
    `padding-top:${item.textOffset || 0}px`
  ].join(';')
  return `<div class="line" style="${style}">${escapeResumeHtml(item.text)}</div>`
}

export function resumePrintHtml(pages, title = '个人简历') {
  const htmlPages = pages
    .map((page) => `<main class="page">${page.items.map(renderPrintItem).join('')}</main>`)
    .join('')

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>${escapeResumeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #e9edef; }
    .page {
      position: relative;
      width: ${RESUME_PAGE.width}px;
      height: ${RESUME_PAGE.height}px;
      margin: 18px auto;
      background: white;
      break-after: page;
      page-break-after: always;
    }
    .page:last-child { break-after: auto; page-break-after: auto; }
    .line, .rule, .photo { position: absolute; }
    .line { white-space: pre; line-height: 1.5; }
    .photo { object-fit: cover; border-radius: 50%; }
    @media print {
      html, body { background: white; }
      .page { margin: 0; width: 210mm; height: 297mm; zoom: 0.9995; }
    }
  </style>
</head>
<body>${htmlPages}</body>
</html>`
}

export async function openResumePrint(pages, name) {
  if (!pages.some((page) => page.items.length)) throw new Error('请先填写简历内容')
  const printWindow = window.open('', '_blank')
  if (!printWindow) throw new Error('浏览器拦截了打印窗口，请允许此页面打开弹窗后重试')
  printWindow.document.open()
  printWindow.document.write(resumePrintHtml(pages, name ? `${name}的简历` : '个人简历'))
  printWindow.document.close()
  await Promise.all([
    printWindow.document.fonts?.ready,
    ...Array.from(printWindow.document.images).map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            img.onload = resolve
            img.onerror = resolve
          })
    )
  ])
  if (printWindow.closed) throw new Error('打印窗口已关闭，请重新导出')
  printWindow.focus()
  printWindow.print()
  return { status: 'print-dialog-opened', pageCount: pages.length }
}
