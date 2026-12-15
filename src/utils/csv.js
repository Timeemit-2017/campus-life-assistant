// 引号内可能换行；报错时要指向用户在原文件里看到的起始行。
export function parseCsv(text) {
  const content = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const rows = []
  let line = 1
  let startLine = 1
  let values = []
  let field = ''
  let quoted = false

  function finishField() {
    values.push(field.trim())
    field = ''
  }

  function finishRow() {
    finishField()
    if (values.some(Boolean) || quoted) {
      const row = { values, line: startLine }
      if (quoted) row.error = '引号未闭合，请检查这一行及其后续内容'
      rows.push(row)
    }
    values = []
    startLine = line + 1
  }

  for (let i = 0; i < content.length; i++) {
    const char = content[i]
    if (char === '"' && quoted && content[i + 1] === '"') {
      field += '"'
      i++
    } else if (char === '"' && (quoted || !field.trim())) {
      quoted = !quoted
    } else if (char === ',' && !quoted) {
      finishField()
    } else if (char === '\n' && !quoted) {
      finishRow()
    } else {
      field += char
    }
    if (char === '\n') line++
  }
  finishRow()
  return rows
}
