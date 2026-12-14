export const STORAGE_KEYS = {
  LEDGER_RECORDS: 'cla_ledger_records',
  LEDGER_BUDGET: 'cla_ledger_budget',
  MAP_CAMPUS: 'cla_map_campus',
  MAP_FAVORITES: 'cla_map_favorites',
  MAP_SEARCH: 'cla_map_search',
  RESUME_PROFILE: 'cla_resume_profile',
  JOB_APPLICATIONS: 'cla_job_applications',
  SCHEDULE_ENTRIES: 'cla_schedule_entries',
  SCHEDULE_SETTINGS: 'cla_schedule_settings',
  SCHEDULE_FOCUS: 'cla_schedule_focus',
  SCHEDULE_SHIFTS: 'cla_schedule_shifts',
  REMINDER_LOG: 'cla_reminder_log',
  CLOUD_CLIENT_KEY: 'cla_cloud_client_key',
  ACCOUNT_PROFILE: 'cla_account_profile',
  LEDGER_DRAFT: 'cla_ledger_draft',
  QUICK_ACTION: 'cla_quick_action'
}

export function getStorage(key, fallback = null) {
  try {
    const val = uni.getStorageSync(key)
    return val !== '' && val !== undefined && val !== null ? val : fallback
  } catch {
    return fallback
  }
}

export function setStorage(key, value) {
  try {
    uni.setStorageSync(key, value)
    return true
  } catch {
    return false
  }
}

export function removeStorage(key) {
  try {
    uni.removeStorageSync(key)
    return true
  } catch {
    return false
  }
}

export function consumeQuickAction(target) {
  const action = getStorage(STORAGE_KEYS.QUICK_ACTION, '')
  const destinations = {
    record: 'ledger',
    shuttle: 'map',
    places: 'map',
    builder: 'resume',
    optimize: 'resume',
    tracker: 'resume',
    applications: 'resume',
    schedule: 'schedule',
    nextclass: 'map',
    classmap: 'map'
  }
  if (target && destinations[action] !== target) return ''
  if (action) removeStorage(STORAGE_KEYS.QUICK_ACTION)
  return action
}

export function scrollToResumeSection(selector, duration = 200) {
  // 小程序查询需要穿透简历子组件；网页端使用普通选择器。
  // #ifdef MP-WEIXIN
  selector = `.page >>> ${selector}`
  // #endif
  uni.pageScrollTo({ selector, duration })
}
