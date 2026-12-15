import { parseBillCsv, billDedupKey } from './billImport.js'
import { isValidDate, isValidTime, parseAmount, BILL_TYPE_LABELS } from './ledger.js'

function rowFields(line) {
  const text = line.replace(/[−－]/g, '-').replace(/：/g, ':').replace(/．/g, '.')
  const date = text.match(/(\d{4})[-/年](\d{1,2})[-/月](\d{2}|\d)日?\s*(\d{1,2}:\d{2})(?::\d{2})?/)
  const datetime = date ? date[1] + '-' + date[2] + '-' + date[3] + ' ' + date[4] : ''
  const remaining = text.replace(date?.[0] || '', ' ').trim()
  const price = remaining.match(/([+-]?)\s*[¥￥]?\s*(\d[\d,]*\.\d{1,2}|\d+)\s*(?:元)?$/)
  const type = /不计收支|转账|退款/.test(remaining) ? '不计收支'
    : /收入|收款/.test(remaining) || price?.[1] === '+' ? '收入'
    : /支出|付款/.test(remaining) || price?.[1] === '-' ? '支出' : ''
  const merchant = remaining.slice(0, price?.index).replace(/不计收支|支出|收入|付款|收款/g, '').trim()
  return [datetime, merchant, type, price?.[2] || '']
}

export function parseBillScreenshot(text, options = {}) {
  const lines = text.replace(/\r/g, '').split('\n')
  const csv = lines.map(line => {
    if (!line.trim()) return ''
    return rowFields(line).map(field => '"' + field.replace(/"/g, '""') + '"').join(',')
  })
  const result = parseBillCsv(['交易时间,交易对方,收/支,金额', ...csv].join('\n'), { ...options, source: 'ocr' })
  for (const row of result.rows) row.importLine -= 1
  for (const error of result.errors) {
    error.line -= 1
    error.draft.importLine = error.line
    error.preview = lines[error.line - 1]
  }
  return result
}

export function correctedBill(draft) {
  const amount = parseAmount(draft.amount)
  const merchant = draft.merchant?.trim()
  if (!merchant || merchant === '/') throw new Error('请填写交易对方')
  if (!isValidDate(draft.date) || !isValidTime(draft.time)) throw new Error('请确认日期和时间')
  if (!BILL_TYPE_LABELS[draft.type]) throw new Error('请选择收支方向')
  if (amount === null) throw new Error('金额须大于 0，最多两位小数')
  const record = { ...draft, amount, merchant }
  record.importKey = record.importKey || billDedupKey(record)
  return record
}
