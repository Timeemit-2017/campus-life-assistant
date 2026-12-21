import { computed, ref, watch } from 'vue'
import {
  applyThemeToDocument,
  detectSystemDark,
  defaultQuickBillCategories,
  loadAppSettings,
  normalizeAppSettings,
  resolveTheme,
  saveAppSettings
} from '../utils/appSettings.js'

// 自定义导航栏需要给微信右上角的菜单按钮留出整行空间。
function readHeaderInset() {
  // #ifdef MP-WEIXIN
  if (typeof uni === 'undefined') return 0
  try {
    const bottom = uni.getMenuButtonBoundingClientRect?.()?.bottom
    if (Number.isFinite(bottom) && bottom > 0) return Math.ceil(bottom)
  } catch {}
  try {
    return (uni.getWindowInfo?.().statusBarHeight || 20) + 44
  } catch { return 64 }
  // #endif
  return 0
}

export const headerInset = ref(readHeaderInset())
const headerStyle = computed(() => headerInset.value ? { '--header-inset': headerInset.value + 'px' } : {})

const settings = ref(loadAppSettings())
const systemDark = ref(detectSystemDark())
let initialized = false

function syncDocumentTheme() {
  applyThemeToDocument(settings.value.theme, systemDark.value)
}

function handleSystemThemeChange(isDark) {
  systemDark.value = Boolean(isDark)
  if (settings.value.theme === 'system') syncDocumentTheme()
}

export function initAppSettings() {
  if (initialized) return
  initialized = true
  // #ifdef MP-WEIXIN
  if (typeof uni !== 'undefined') uni.onWindowResize?.(() => { headerInset.value = readHeaderInset() })
  // #endif
  syncDocumentTheme()
  // #ifdef H5
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    systemDark.value = mediaQuery.matches
    mediaQuery.addEventListener?.('change', (event) => handleSystemThemeChange(event.matches))
  }
  // #endif
  // #ifndef H5
  if (typeof uni !== 'undefined' && typeof uni.onThemeChange === 'function') {
    uni.onThemeChange(({ theme }) => handleSystemThemeChange(theme === 'dark'))
  }
  // #endif
  watch(settings, syncDocumentTheme, { deep: true })
}

export function useAppSettings() {
  initAppSettings()

  const themeClass = computed(() =>
    resolveTheme(settings.value.theme, systemDark.value) === 'dark' ? 'theme-dark' : 'theme-light'
  )
  const railDirection = computed(() => settings.value.railDirection)

  function reload() {
    systemDark.value = detectSystemDark()
    settings.value = loadAppSettings()
    syncDocumentTheme()
  }

  function update(patch) {
    const next = normalizeAppSettings({ ...settings.value, ...patch })
    if (!saveAppSettings(next)) {
      if (typeof uni !== 'undefined' && typeof uni.showToast === 'function') {
        uni.showToast({ title: '设置保存失败，请重试', icon: 'none' })
      }
      return false
    }
    settings.value = next
    return true
  }

  function setTheme(theme) {
    return update({ theme })
  }

  function setRailDirection(railDirection) {
    return update({ railDirection })
  }

  function setQuickBillCategories(quickBillCategories) {
    return update({ quickBillCategories })
  }

  function resetQuickBillCategories() {
    return update({ quickBillCategories: defaultQuickBillCategories() })
  }

  return {
    settings,
    themeClass,
    headerStyle,
    railDirection,
    reload,
    update,
    setTheme,
    setRailDirection,
    setQuickBillCategories,
    resetQuickBillCategories
  }
}
