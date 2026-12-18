import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from './ledger.js'

export const THEME_MODES = ['system', 'light', 'dark']
export const RAIL_DIRECTIONS = ['horizontal', 'vertical']

export const DEFAULT_QUICK_BILL_CATEGORIES = Object.freeze({
  expense: [...EXPENSE_CATEGORIES],
  income: [...INCOME_CATEGORIES]
})

const MAX_CATEGORY_LENGTH = 12
const MAX_CATEGORY_COUNT = 20

export function defaultQuickBillCategories() {
  return {
    expense: [...DEFAULT_QUICK_BILL_CATEGORIES.expense],
    income: [...DEFAULT_QUICK_BILL_CATEGORIES.income]
  }
}

export function normalizeQuickCategoryList(list, fallback) {
  if (!Array.isArray(list)) return [...fallback]
  const cleaned = [
    ...new Set(
      list
        .map((item) => String(item ?? '').trim())
        .filter((item) => item && item.length <= MAX_CATEGORY_LENGTH)
    )
  ]
  return cleaned.length ? cleaned.slice(0, MAX_CATEGORY_COUNT) : [...fallback]
}

export function normalizeAppSettings(raw) {
  const theme = THEME_MODES.includes(raw?.theme) ? raw.theme : 'system'
  const railDirection = RAIL_DIRECTIONS.includes(raw?.railDirection)
    ? raw.railDirection
    : 'horizontal'
  return {
    theme,
    railDirection,
    quickBillCategories: {
      expense: normalizeQuickCategoryList(
        raw?.quickBillCategories?.expense,
        DEFAULT_QUICK_BILL_CATEGORIES.expense
      ),
      income: normalizeQuickCategoryList(
        raw?.quickBillCategories?.income,
        DEFAULT_QUICK_BILL_CATEGORIES.income
      )
    }
  }
}

export function loadAppSettings() {
  return normalizeAppSettings(getStorage(STORAGE_KEYS.APP_SETTINGS, null))
}

export function saveAppSettings(settings) {
  return setStorage(STORAGE_KEYS.APP_SETTINGS, normalizeAppSettings(settings))
}

export function detectSystemDark() {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  }
  if (typeof uni !== 'undefined' && typeof uni.getSystemInfoSync === 'function') {
    try {
      return uni.getSystemInfoSync().theme === 'dark'
    } catch {
      return false
    }
  }
  return false
}

export function resolveTheme(theme, systemDark = detectSystemDark()) {
  if (theme === 'light' || theme === 'dark') return theme
  return systemDark ? 'dark' : 'light'
}

export function applyThemeToDocument(theme, systemDark = detectSystemDark()) {
  if (typeof document === 'undefined') return
  const resolved = resolveTheme(theme, systemDark)
  document.documentElement.dataset.theme = resolved
  document.documentElement.style.colorScheme = resolved
}
