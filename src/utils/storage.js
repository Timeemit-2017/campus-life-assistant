export const STORAGE_KEYS = {
  LEDGER_RECORDS: 'cla_ledger_records',
  LEDGER_BUDGET: 'cla_ledger_budget',
  BILL_MERCHANT_RULES: 'cla_bill_merchant_rules',
  BILL_CUSTOM_CATEGORIES: 'cla_bill_custom_categories',
  BILL_CATEGORY_BUDGETS: 'cla_bill_category_budgets',
  MAP_MIGRATION: 'cla_map_favorites_v2',
  MAP_CORRECTIONS: 'cla_map_corrections',
  MAP_CAMPUS: 'cla_map_campus',
  MAP_FAVORITES: 'cla_map_favorites',
  RESUME_PROFILE: 'cla_resume_profile',
  JOB_APPLICATIONS: 'cla_job_applications',
  SCHEDULE_ENTRIES: 'cla_schedule_entries',
  SCHEDULE_SETTINGS: 'cla_schedule_settings',
  SCHEDULE_SHIFTS: 'cla_schedule_shifts',
  REMINDER_LOG: 'cla_reminder_log',
  CLOUD_CLIENT_KEY: 'cla_cloud_client_key',
  ACCOUNT_PROFILE: 'cla_account_profile',
  APP_SETTINGS: 'cla_app_settings'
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
