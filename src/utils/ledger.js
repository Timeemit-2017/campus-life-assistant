import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'

export const EXPENSE_CATEGORIES = ['餐饮', '学习', '交通', '购物', '娱乐', '其他']
export const INCOME_CATEGORIES = ['生活费', '兼职', '奖学金', '其他']

export const CATEGORY_META = {
  餐饮: { color: '#a66e5e', bg: '#efe3df' },
  学习: { color: '#526e86', bg: '#dae4ec' },
  交通: { color: '#5a7a70', bg: '#dce7e3' },
  购物: { color: '#786b8a', bg: '#e5e1ec' },
  娱乐: { color: '#8f7556', bg: '#ece4da' },
  生活费: { color: '#5a7a70', bg: '#dce7e3' },
  兼职: { color: '#526e86', bg: '#dae4ec' },
  奖学金: { color: '#8a6b52', bg: '#eae1d8' },
  其他: { color: '#73828c', bg: '#e3e8ec' }
}

export function getCategoryMeta(cat) {
  return CATEGORY_META[cat] || CATEGORY_META['其他']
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
  return Array.isArray(list) ? list : []
}

export function saveLedgerRecords(records) {
  return setStorage(STORAGE_KEYS.LEDGER_RECORDS, records)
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

export function summarizeMonth(records, monthStr, budget) {
  const monthList = records
    .filter((r) => r && typeof r.date === 'string' && r.date.startsWith(monthStr))
    .sort((a, b) =>
      b.date > a.date ? 1 : b.date < a.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)
    )

  let expenseCents = 0
  let incomeCents = 0
  const catMap = {}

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

  const budgetPercent = budget > 0 ? Math.min(999, Math.round((expense / budget) * 100)) : 0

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
    const sign = r.type === 'income' ? '+' : '-'
    const note = r.note ? ` (${r.note})` : ''
    lines.push(`${r.date} [${r.category}] ${sign}¥${Number(r.amount).toFixed(2)}${note}`)
  }
  return lines.join('\n')
}
