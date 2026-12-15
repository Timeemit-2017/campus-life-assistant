function normalizeHeader(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\u00a0:：()（）/\\-]/g, '')
}

function splitDelimitedLine(line, delimiter) {
  const cells = []
  let current = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        current += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        current += char
      }
      continue
    }
    if (char === '"') {
      quoted = true
      continue
    }
    if (char === delimiter) {
      cells.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  cells.push(current.trim())
  return cells
}

function detectDelimiter(lines) {
  const candidates = ['\t', ',', '，', '|', ';', '；']
  let best = '\t'
  let bestCount = 0
  for (const candidate of candidates) {
    const count = lines.reduce((total, line) => total + line.split(candidate).length - 1, 0)
    if (count > bestCount) {
      bestCount = count
      best = candidate
    }
  }
  return bestCount > 0 ? best : null
}

function decodeEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
}

function stripTags(text) {
  return decodeEntities(String(text || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

function parseHtmlRows(text) {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(text, 'text/html')
    return [...doc.querySelectorAll('table tr')].map((row) =>
      [...row.querySelectorAll('th,td')].map((cell) => cell.textContent.trim())
    )
  }
  return [...text.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
    [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) => stripTags(cell[1]))
  )
}

function extractRows(source) {
  if (/<table[\s>]/i.test(source) || /<tr[\s>]/i.test(source)) {
    return parseHtmlRows(source).filter((row) => row.some((cell) => String(cell).trim()))
  }
  const lines = source.split(/\r?\n/).filter((line) => line.trim())
  const delimiter = detectDelimiter(lines)
  return lines.map((line) =>
    delimiter
      ? splitDelimitedLine(line, delimiter)
      : line
          .trim()
          .split(/\t|\s{2,}/)
          .map((cell) => cell.trim())
          .filter(Boolean)
  )
}

function headerMapping(row, headerIndex) {
  const mapping = {}
  row.forEach((cell, index) => {
    const field = headerIndex.get(normalizeHeader(cell))
    if (field && mapping[field] === undefined) mapping[field] = index
  })
  return Object.keys(mapping).length >= 2 ? mapping : null
}

function readFields(row, mapping, fields) {
  return Object.fromEntries(fields.map(field => [field, row[mapping[field]] || '']))
}

/** 同一份表可包含重复表头。首个表头之前按内容推断列，之后沿用最近的表头。 */
export function tableParser({ aliases, classify, buildEntries, countKey, emptyMessage }) {
  const headerIndex = new Map()
  const fields = Object.keys(aliases)
  for (const [field, names] of Object.entries(aliases)) {
    for (const name of names) headerIndex.set(normalizeHeader(name), field)
  }

  return source => {
    const rows = extractRows(source)
    const entries = []
    const errors = []
    if (!rows.length) errors.push({ line: 0, message: emptyMessage })
    let mapping = null
    rows.forEach((row, index) => {
      if (!row.some(cell => String(cell).trim())) return
      const header = headerMapping(row, headerIndex)
      if (header) {
        mapping = header
        return
      }
      const values = mapping ? readFields(row, mapping, fields) : classify(row)
      entries.push(...buildEntries(values, index + 1, errors))
    })
    return { entries, errors, stats: { rows: rows.length, [countKey]: entries.length } }
  }
}
