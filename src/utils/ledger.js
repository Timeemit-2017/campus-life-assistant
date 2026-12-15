import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'
import { budgetCrossings } from './billBudget.js'
export { budgetCrossings } from './billBudget.js'
import { showLocalReminder } from './reminders.js'

export const EXPENSE_CATEGORIES = ['餐饮', '学习', '交通', '购物', '娱乐', '医疗', '其他']
export const INCOME_CATEGORIES = ['生活费', '兼职', '奖学金', '其他']
export const NEUTRAL_CATEGORIES = ['转账', '退款', '其他']
export const BILL_TYPE_LABELS = { expense: '支出', income: '收入', neutral: '不计收支' }
export const BILL_SIGNS = { expense: '−', income: '+', neutral: '' }
export const BILL_MERCHANT_RULES_KEY = STORAGE_KEYS.BILL_MERCHANT_RULES
const CATEGORY_KEY = STORAGE_KEYS.BILL_CUSTOM_CATEGORIES
const CATEGORY_BUDGET_KEY = STORAGE_KEYS.BILL_CATEGORY_BUDGETS

export const CATEGORY_META = {
  餐饮: { color: '#a66e5e', bg: '#efe3df' },
  学习: { color: '#526e86', bg: '#dae4ec' },
  交通: { color: '#5a7a70', bg: '#dce7e3' },
  购物: { color: '#786b8a', bg: '#e5e1ec' },
  娱乐: { color: '#8f7556', bg: '#ece4da' },
  医疗: { color: '#9b6474', bg: '#efe0e5' },
  转账: { color: '#73828c', bg: '#e3e8ec' },
  退款: { color: '#73828c', bg: '#e3e8ec' },
  生活费: { color: '#5a7a70', bg: '#dce7e3' },
  兼职: { color: '#526e86', bg: '#dae4ec' },
  奖学金: { color: '#8a6b52', bg: '#eae1d8' },
  其他: { color: '#73828c', bg: '#e3e8ec' }
}

export function getCategoryMeta(cat) {
  return Object.prototype.hasOwnProperty.call(CATEGORY_META, cat) ? CATEGORY_META[cat] : CATEGORY_META['其他']
}

export function createSampleRecords(monthStr) {
  const m = monthStr || getMonthStr(0)
  const now = Date.now()
  return [
    {
      id: `s1_${now}`,
      type: 'income',
      category: '生活费',
      amount: 1800,
      date: `${m}-01`,
      note: '本月生活费到账',
      createdAt: now - 4
    },
    {
      id: `s2_${now}`,
      type: 'expense',
      category: '餐饮',
      amount: 18.5,
      date: `${m}-05`,
      note: '芙蓉餐厅午饭',
      createdAt: now - 3
    },
    {
      id: `s3_${now}`,
      type: 'expense',
      category: '学习',
      amount: 64,
      date: `${m}-08`,
      note: '专业课教材打印',
      createdAt: now - 2
    },
    {
      id: `s4_${now}`,
      type: 'expense',
      category: '交通',
      amount: 12,
      date: `${m}-10`,
      note: '思明-翔安跨校区通勤',
      createdAt: now - 1
    },
    {
      id: `s5_${now}`,
      type: 'income',
      category: '兼职',
      amount: 260,
      date: `${m}-12`,
      note: '学院助管津贴',
      createdAt: now
    }
  ]
}

export function getTodayStr() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function getMonthStr(offset = 0, baseMonth = '') {
  const today = new Date()
  const [year, month] = baseMonth
    ? baseMonth.split('-').map(Number)
    : [today.getFullYear(), today.getMonth() + 1]
  const now = new Date(year, month - 1 + offset, 1)
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function parseAmount(value) {
  const text = String(value ?? '').trim()
  if (!/^\d*(?:\.\d{0,2})?$/.test(text)) return null
  const cents = Math.round(Number(text) * 100)
  return Number.isSafeInteger(cents) && cents > 0 ? cents / 100 : null
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function loadLedgerRecords() {
  const list = getStorage(STORAGE_KEYS.LEDGER_RECORDS, [])
  if (!Array.isArray(list)) return []
  // 旧版地图快速记账仅保存了 place 快照。读时兼容，不改写原始数据。
  return list.map((record) => {
    if (record?.place && record.placeId === undefined) {
      return { ...record, placeId: record.place.placeId ?? null }
    }
    return record
  })
}

export function getBillCategories(type, custom = getStorage(CATEGORY_KEY, [])) {
  if (type === 'income') return INCOME_CATEGORIES
  if (type === 'neutral') return NEUTRAL_CATEGORIES
  if (!Array.isArray(custom)) return EXPENSE_CATEGORIES
  return [...new Set([...EXPENSE_CATEGORIES, ...custom.filter((name) => typeof name === 'string' && name.trim())])]
}

export function saveExpenseCategory(name) {
  if (!name || name.length > 12 || ['全部分类', '其余分类', '__proto__'].includes(name)) return false
  const custom = getBillCategories('expense').filter((cat) => !EXPENSE_CATEGORIES.includes(cat))
  return setStorage(CATEGORY_KEY, [...new Set([...custom, name])])
}

export function isValidTime(value) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''))
}

export function getCurrentTime() {
  const date = new Date()
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export function loadMerchantRules() {
  const rules = getStorage(BILL_MERCHANT_RULES_KEY, {})
  return rules && typeof rules === 'object' && !Array.isArray(rules) ? rules : {}
}

export function rememberBillMerchants(records) {
  const rules = loadMerchantRules()
  for (const record of records) {
    const key = String(record.merchant || '').trim().toLowerCase()
    if (!key) continue
    rules[`merchant:${key}`] = {
      category: record.category,
      type: record.type,
      placeId: record.placeId ?? null
    }
  }
  return setStorage(BILL_MERCHANT_RULES_KEY, rules)
}

export function filterLedgerRecords(records, options = {}) {
  const { type = 'all', category = '', query = '', placeId = null, start, end } = options
  const text = String(query).trim().toLowerCase()
  return records.filter((record) => {
    if (type !== 'all' && record.type !== type) return false
    if (category && record.category !== category) return false
    if (placeId !== null && record.placeId !== placeId) return false
    if (start && record.date < start || end && record.date > end) return false
    if (!text) return true
    const fields = [record.merchant, record.note, record.category, record.sourceOrderId]
    return fields.some((value) => String(value || '').toLowerCase().includes(text))
  })
}

export function saveLedgerRecords(records) {
  const previous = loadLedgerRecords()
  if (!setStorage(STORAGE_KEYS.LEDGER_RECORDS, records)) return false
  // 历史月份的批量补录不触发当前预算提醒。一次保存跨越两档时只发最高档。
  const month = getMonthStr()
  const alerts = budgetCrossings(previous, records, month, loadMonthlyBudget(), loadCategoryBudgets())
  if (alerts.length && typeof uni.showToast === 'function') {
    setTimeout(() => showLocalReminder({
      title: '预算提醒',
      key: 'ledger:' + month,
      body: alerts.map(({ name, level }) => name + '预算已达 ' + level + '%').join('，')
    }), 350)
  }
  return true
}

export function loadCategoryBudgets() {
  const budgets = getStorage(CATEGORY_BUDGET_KEY, {})
  return Object.fromEntries(Object.entries(budgets).filter(([, amount]) => parseAmount(amount) !== null))
}

export function saveCategoryBudget(category, amount) {
  const budgets = loadCategoryBudgets()
  if (amount === 0) delete budgets[category]
  else if (parseAmount(amount) !== null && getBillCategories('expense').includes(category)) {
    budgets[category] = parseAmount(amount)
  } else return false
  return setStorage(CATEGORY_BUDGET_KEY, budgets)
}

export function loadMonthlyBudget() {
  const val = Number(getStorage(STORAGE_KEYS.LEDGER_BUDGET, 1500))
  return Number.isFinite(val) && val > 0 ? val : 1500
}

export function saveMonthlyBudget(budget) {
  const val = parseAmount(budget)
  if (val === null) return false
  return setStorage(STORAGE_KEYS.LEDGER_BUDGET, val)
}

export function newestBillFirst(a, b) {
  return b.date.localeCompare(a.date) ||
    String(b.time || '').localeCompare(String(a.time || '')) ||
    (b.createdAt || 0) - (a.createdAt || 0)
}

export function summarizeMonth(records, monthStr, budget) {
  const monthList = records
    .filter((r) => r && typeof r.date === 'string' && r.date.startsWith(monthStr))
    .sort(newestBillFirst)

  let expenseCents = 0
  let incomeCents = 0
  const catMap = Object.create(null)

  for (const record of monthList) {
    const amount = Number(record.amount)
    if (!Number.isFinite(amount) || amount <= 0) continue
    const cents = Math.round(amount * 100)
    if (record.type === 'income') {
      incomeCents += cents
    } else if (record.type === 'expense') {
      expenseCents += cents
      catMap[record.category] = (catMap[record.category] || 0) + cents
    }
  }

  const expense = expenseCents / 100
  const income = incomeCents / 100

  const categoryStats = Object.keys(catMap)
    .map((name) => ({
      name,
      color: getCategoryMeta(name).color,
      amount: catMap[name] / 100,
      percent: expenseCents > 0 ? Math.round((catMap[name] / expenseCents) * 100) : 0
    }))
    .sort((a, b) => b.amount - a.amount)

  const budgetPercent = budget > 0 ? Math.min(999, Math.floor(expenseCents * 100 / Math.round(budget * 100))) : 0

  return {
    monthList,
    expense: expense.toFixed(2),
    income: income.toFixed(2),
    balance: (income - expense).toFixed(2),
    budgetPercent,
    categoryStats
  }
}

export function formatLedgerExport(monthStr, summary) {
  const lines = [
    `【${monthStr} 个人收支汇总】`,
    `支出：¥${summary.expense} | 收入：¥${summary.income} | 结余：¥${summary.balance}`,
    '--- 明细 ---'
  ]
  for (const r of summary.monthList) {
    const sign = r.type === 'income' ? '+' : r.type === 'neutral' ? '不计收支 ' : '-'
    const note = r.note ? ` (${r.note})` : ''
    lines.push(`${r.date}${r.time ? ` ${r.time}` : ''} [${r.category}] ${sign}¥${Number(r.amount).toFixed(2)}${r.merchant ? ` ${r.merchant}` : ''}${note}`)
  }
  return lines.join('\n')
}
