import { getMonthStr, loadLedgerRecords, loadMonthlyBudget, summarizeMonth } from './ledger.js'
import { STORAGE_KEYS, getStorage } from './storage.js'
import { diagnoseResume, loadJobApplications, summarizeJobApplications } from './resume.js'

function calcResumeQuickScore(profile) {
  if (!profile || typeof profile !== 'object') return null
  const role = String(profile.targetRole || '').trim()
  const summary = String(profile.summary || '').trim()
  const experience = String(profile.experience || '').trim()
  if (!role && !summary && !experience && !String(profile.jdText || '').trim()) return null
  return diagnoseResume({ targetRole: role, summary, experience }).score
}

export function getHomeOverview() {
  const budget = loadMonthlyBudget()
  const month = summarizeMonth(loadLedgerRecords(), getMonthStr(), budget)
  const jobs = summarizeJobApplications(loadJobApplications())
  const campusKey =
    getStorage(STORAGE_KEYS.MAP_CAMPUS, 'siming') === 'xiangan' ? 'xiangan' : 'siming'
  const profile = getStorage(STORAGE_KEYS.RESUME_PROFILE, null)

  return {
    monthExpense: month.expense,
    monthBalance: month.balance,
    budgetPercent: month.budgetPercent,
    campusKey,
    campusLabel: campusKey === 'xiangan' ? '翔安校区' : '思明校区',
    resumeScore: calcResumeQuickScore(profile),
    activeJobs: jobs.activeCount,
    offerJobs: jobs.offerCount
  }
}
