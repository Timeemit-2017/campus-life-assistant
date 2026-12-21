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

// 普通页面避开整颗胶囊，地图搜索框与胶囊共用一行。
function readHeader() {
  // #ifdef MP-WEIXIN
  if (typeof uni === 'undefined') return {}
  try {
    const { top, bottom, left } = uni.getMenuButtonBoundingClientRect()
    if (Number.isFinite(bottom) && bottom > 0) {
      const inset = Math.ceil(bottom)
      if (Number.isFinite(top) && bottom > top && Number.isFinite(left) && left > 0) {
        return { inset, center: (top + bottom) / 2, left }
      }
      return { inset }
    }
  } catch {}
  try {
    return { inset: (uni.getWindowInfo?.().statusBarHeight || 20) + 44 }
  } catch { return { inset: 64 } }
  // #endif
  return {}
}

const header = ref(readHeader())
const headerStyle = computed(() => header.value.inset ? { '--header-inset': header.value.inset + 'px' } : {})
// 搜索栏默认上边距 14px，微信端搜索框高 42px。
export const mapInset = computed(() => header.value.center
  ? Math.max(0, header.value.center - 14 - 21)
  : header.value.inset || 0
)
const mapHeaderStyle = computed(() => header.value.center ? {
  ...headerStyle.value,
  '--map-inset': mapInset.value + 'px',
  '--capsule-left': header.value.left + 'px'
} : headerStyle.value)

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
  if (typeof uni !== 'undefined') uni.onWindowResize?.(() => { header.value = readHeader() })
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
    mapHeaderStyle,
    railDirection,
    reload,
    update,
    setTheme,
    setRailDirection,
    setQuickBillCategories,
    resetQuickBillCategories
  }
}
