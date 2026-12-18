import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'

const DESKTOP_WIDTH = 900
const DESKTOP_INSETS = { left: 20, right: 76, top: 124, bottom: 45 }
const MOBILE_INSETS = { left: 8, right: 60, top: 124, bottom: 36 }

export function useMapLayout(onInsetsChange, railDirection) {
  const desktop = ref(uni.getSystemInfoSync().windowWidth >= DESKTOP_WIDTH)
  const panelInsets = ref({})
  const insets = computed(() => ({
    ...(desktop.value ? DESKTOP_INSETS : MOBILE_INSETS),
    ...panelInsets.value
  }))
  let visible = false

  async function measurePanels() {
    if (!visible) return
    await nextTick()
    if (!visible) return

    uni
      .createSelectorQuery()
      .select('.navigation-screen')
      .boundingClientRect()
      .select('.destination-sheet')
      .boundingClientRect()
      .select('.location-status')
      .boundingClientRect()
      .select('.map-schedule-rail')
      .boundingClientRect()
      .select('.map-timeline')
      .boundingClientRect()
      .exec(([screen, sheet, locationCard, rail, timeline]) => {
        if (!visible || !screen) return
        const next = {}
        if (timeline) next.bottom = Math.ceil(screen.bottom - timeline.top + 10)
        const horizontalRail = railDirection?.value === 'horizontal'
        if (desktop.value) {
          const panel = sheet || (horizontalRail ? null : rail)
          if (panel) next.left = Math.ceil(panel.right - screen.left + 12)
          if (horizontalRail && rail?.bottom) {
            const top = rail.bottom - screen.top
            if (top > 0) next.top = Math.ceil(top + 10)
          }
        } else {
          if (sheet) next.bottom = Math.ceil(screen.bottom - sheet.top + 12)
          const top = Math.max(locationCard?.bottom || 0, rail?.bottom || 0) - screen.top
          if (top > 0) next.top = Math.ceil(top + 10)
        }
        if (['left', 'top', 'bottom'].every(key => next[key] === panelInsets.value[key])) return
        panelInsets.value = next
        nextTick(() => { if (visible) onInsetsChange() })
      })
  }

  function resize({ size }) {
    desktop.value = size.windowWidth >= DESKTOP_WIDTH
    measurePanels()
  }

  function hide() {
    visible = false
    // #ifdef H5
    document.documentElement.classList.remove('campus-map-open')
    // #endif
  }

  onShow(() => {
    visible = true
    // #ifdef H5
    document.documentElement.classList.add('campus-map-open')
    // #endif
    measurePanels()
  })
  onHide(hide)
  onMounted(() => {
    uni.onWindowResize(resize)
    measurePanels()
  })
  onUnmounted(() => {
    uni.offWindowResize(resize)
    hide()
  })

  return { insets, measurePanels }
}
