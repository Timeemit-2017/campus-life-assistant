import { isValidDate, isValidTime, parseAmount } from './ledger.js'
import { parseCsv } from './csv.js'

export { parseCsv }
export { decodeTextFile as decodeBillBytes } from './decodeTextFile.js'

const clean = (value) => String(value ?? '').replace(/^\uFEFF/, '').trim()
const normalize = (value) => clean(value).toLowerCase().replace(/[\s()（）·]/g, '')

const FIELDS = {
  datetime: ['交易时间', '交易创建时间', '创建时间', '付款时间'],
  merchant: ['交易对方', '商户', '商户名称'],
  amount: ['金额(元)', '金额（元）', '金额'],
  type: ['收/支', '收支', '收/支类型'],
  order: ['交易单号', '交易订单号', '订单号'],
  payment: ['支付方式', '收/付款方式', '付款方式'],
  note: ['商品', '商品名称', '商品说明', '备注'],
  status: ['当前状态', '交易状态'],
  transactionType: ['交易类型', '交易分类']
}

const fieldByHeader = new Map()
for (const [field, names] of Object.entries(FIELDS)) {
  for (const name of names) fieldByHeader.set(normalize(name), field)
}

function findHeader(csv) {
  const required = ['datetime', 'merchant', 'amount', 'type']
  for (const [index, row] of csv.entries()) {
    const columns = {}
    row.values.forEach((label, column) => {
      const field = fieldByHeader.get(normalize(label))
      if (field && columns[field] === undefined) columns[field] = column
    })
    if (required.every(field => columns[field] !== undefined)) return { index, columns }
  }
  throw new Error('未找到交易时间、交易对方、金额与收/支列。请选择微信或支付宝导出的 CSV 账单。')
}

function detectSource(csv, index) {
  // 只看表头及导出说明，避免把支付宝账单中含“微信”的商品当作微信账单。
  const metadata = csv.slice(0, index).map(row => row.values.join(' ')).join('\n')
  if (metadata.includes('支付宝')) return 'alipay'
  if (metadata.includes('微信') || csv[index].values.includes('当前状态')) return 'wechat'
  return 'alipay'
}

function parseDateTime(value) {
  const match = clean(value).match(/^(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})日?[ T]+(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (!match) return null
  const date = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`
  const time = `${match[4].padStart(2, '0')}:${match[5]}`
  return isValidDate(date) && isValidTime(time) ? { date, time } : null
}

const incomeCategories = [
  ['奖学金', /奖学金/],
  ['兼职', /工资|兼职|助教|助管/],
  ['生活费', /生活费/]
]
const expenseCategories = [
  ['餐饮', /餐厅|食堂|饭|面馆|咖啡|奶茶|饮品|小吃|美团|饿了么|瑞幸|肯德基|麦当劳/],
  ['医疗', /医院|药|门诊|诊所/],
  ['学习', /书店|书局|教材|打印|文具|复印|学费|考试/],
  ['交通', /公交|地铁|打车|滴滴|车票|铁路|单车|校车/],
  ['购物', /超市|便利店|购物|淘宝|天猫|京东|百货|商店/],
  ['娱乐', /电影|影院|游戏|音乐|KTV|游乐/]
]

export function inferBillCategory(merchant, note = '', type = 'expense') {
  const text = `${merchant} ${note}`
  if (type === 'neutral') return /退[款货]/.test(text) ? '退款' : '转账'
  const rules = type === 'income' ? incomeCategories : expenseCategories
  for (const [category, pattern] of rules) {
    if (pattern.test(text)) return category
  }
  return '其他'
}

export function createMerchantMatcher(places = []) {
  const aliases = new Map()
  for (const place of places) {
    for (const label of [place.name, ...(place.aliases || [])]) {
      const name = normalize(label)
      if (name.length < 2) continue
      const ambiguous = aliases.has(name) && aliases.get(name) !== place.id
      aliases.set(name, ambiguous ? null : place.id)
    }
  }

  // 优先完整名称，其次最长别名。同长且指向不同地点时，交给用户选择。
  const names = [...aliases.keys()].sort((a, b) => b.length - a.length)
  const cache = new Map()
  return merchant => {
    const name = normalize(merchant)
    if (aliases.has(name)) return aliases.get(name)
    if (cache.has(name)) return cache.get(name)

    let longest = 0
    let placeId = null
    for (const alias of names) {
      if (alias.length < longest) break
      if (!name.includes(alias)) continue
      const id = aliases.get(alias)
      if (longest > 0 && id !== placeId) {
        placeId = null
        break
      }
      placeId = id
      longest = alias.length
    }
    cache.set(name, placeId)
    return placeId
  }
}

export function billDedupKey(record) {
  return JSON.stringify([
    clean(record.merchant).toLowerCase(),
    Math.round(Number(record.amount) * 100),
    `${record.date} ${String(record.time || '00:00').slice(0, 5)}`,
    clean(record.sourceOrderId)
  ])
}

export function partitionBillImport(rows, existing = []) {
  const seen = new Set()
  const fresh = []
  const duplicates = []

  // 用户修改过商户、时间或金额时，原订单和修改后的记录都不能再次导入。
  function remember(row, key) {
    seen.add(key)
    if (row.importKey) seen.add(row.importKey)
  }

  for (const row of existing) remember(row, billDedupKey(row))
  for (const row of rows) {
    const key = billDedupKey(row)
    if (seen.has(key) || seen.has(row.importKey)) {
      duplicates.push(row)
      continue
    }
    remember(row, key)
    fresh.push(row)
  }
  return { fresh, duplicates }
}

function transactionType(direction, status) {
  if (/已全额退款/.test(status)) return 'neutral'
  if (/^(支出|付款)$/.test(direction)) return 'expense'
  if (/^(收入|收款)$/.test(direction)) return 'income'
  if (/^(不计收支|不计收入|不计支出|中性|其他|\/|—|-)$/.test(direction)) return 'neutral'
  return ''
}

function isSummaryRow(values) {
  return values.length <= 2 && /^([-—=]|共\d|合计|导出|收支|注[：:]|说明|统计)/.test(values[0])
}

function readTransaction(row, columns, source, merchantRules, matchPlace) {
  const get = field => row.values[columns[field]] || ''
  const status = get('status')
  if (/交易关闭|支付失败|已撤销|已取消/.test(status)) return null

  const merchant = get('merchant')
  const type = transactionType(get('type'), status)
  const note = get('note') === '/' ? '' : get('note')
  const description = [note, get('transactionType'), status].join(' ')
  const rule = merchantRules[`merchant:${merchant.toLowerCase()}`]
  const category = rule?.type === type ? rule.category : inferBillCategory(merchant, description, type)
  // null 表示用户明确取消地点，不能重新匹配。
  const placeId = rule?.placeId === undefined ? matchPlace(merchant) : rule.placeId

  return {
    ...parseDateTime(get('datetime')),
    amount: parseAmount(get('amount').replace(/[¥￥,\s]/g, '')),
    merchant,
    type,
    note,
    category,
    placeId,
    source,
    sourceOrderId: get('order') === '/' ? '' : get('order'),
    paymentMethod: get('payment'),
    importLine: row.line
  }
}

function rowError(row, draft) {
  const problems = []
  if (row.error) problems.push(row.error)
  if (!draft.date) problems.push('交易时间无效')
  if (draft.amount === null) problems.push('金额须大于 0 且最多两位小数')
  if (!draft.merchant || draft.merchant === '/') problems.push('缺少交易对方')
  if (!draft.type) problems.push('无法识别收支方向')
  if (!problems.length) return null
  return {
    line: row.line,
    message: problems.join('；'),
    preview: row.values.join(' | ').slice(0, 180),
    draft
  }
}

export function parseBillCsv(text, { source = 'auto', places = [], merchantRules = {} } = {}) {
  const csv = parseCsv(text)
  const { index, columns } = findHeader(csv)
  if (source === 'auto') source = detectSource(csv, index)
  const matchPlace = createMerchantMatcher(places)
  const rows = []
  const errors = []
  let skipped = 0

  for (const row of csv.slice(index + 1)) {
    if (isSummaryRow(row.values)) continue
    const record = readTransaction(row, columns, source, merchantRules, matchPlace)
    if (!record) {
      skipped++
      continue
    }
    const error = rowError(row, record)
    if (error) {
      errors.push(error)
      continue
    }
    record.importKey = billDedupKey(record)
    rows.push(record)
  }
  return { rows, errors, skipped, source, total: rows.length + errors.length + skipped }
}
