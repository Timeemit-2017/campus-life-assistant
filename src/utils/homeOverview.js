import { getMonthStr, loadLedgerRecords, loadMonthlyBudget, summarizeMonth } from './ledger.js'
import { STORAGE_KEYS, getStorage } from './storage.js'

export function getHomeOverview() {
  const budget = loadMonthlyBudget()
  const month = summarizeMonth(loadLedgerRecords(), getMonthStr(), budget)
  const campusKey =
    getStorage(STORAGE_KEYS.MAP_CAMPUS, 'siming') === 'xiangan' ? 'xiangan' : 'siming'

  return {
    monthExpense: month.expense,
    monthBalance: month.balance,
    budgetPercent: month.budgetPercent,
    campusKey,
    campusLabel: campusKey === 'xiangan' ? '翔安校区' : '思明校区'
  }
}
