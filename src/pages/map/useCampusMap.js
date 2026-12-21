import { computed, nextTick, onUnmounted, reactive, ref, watch } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import { STORAGE_KEYS, setStorage } from '@/utils/storage'
import { consumeTabShortcut } from '@/utils/navigation'
import { CAMPUS_META } from '@/utils/xmuMapData'
import { useMapSelection } from '@/composables/useMapSelection'
import { useMapPosition } from '@/composables/useMapPosition'
import { useBillMap } from '@/composables/useBillMap'
import { useMapLayout } from '@/composables/useMapLayout'
import { SHUTTLE_URL } from '@/utils/mapPresentation'
import { readStoredCampus, useMapPlaces } from '@/composables/useMapPlaces'
import { useMapSchedule } from '@/composables/useMapSchedule'
import { useSchedule } from '@/composables/useSchedule'
import { useAppSettings } from '@/composables/useAppSettings'

export function useCampusMap() {
  const appSettings = useAppSettings()
  const places = useMapPlaces()
  const { campus, meta, campusPlaces, keyword, category, filteredPlaces, clearFilters } = places
  const atlas = ref(null)
  const overlay = ref('')
  const labels = ref(true)
  const nativeMap = ref(false)
  const zoomLevel = ref(1)
  const following = ref(false)
  const choices = ref([])
  const selectedId = ref(null)
  const pinAction = ref(null)
  const routeTarget = ref(null)
  const route = ref([])
  const expanded = ref(false)
  const activeScheduleId = ref('')

  const gps = useMapPosition({
    meta, campus, campusPlaces, filteredPlaces, selectedId, atlas, following, overlay,
    nativeMap, switchCampus
  })
  const { position, mapCenter, mapLocation, locationHeadline, locationDetail, activePlace } = gps
  const schedule = useSchedule()
  const bills = useBillMap(campus, zoomLevel, schedule.settings)
  const { billLayer, billPeriod, showingBills, mappedBills, selectedCell } = bills
  const selection = useMapSelection({
    atlas, campus, meta, campusPlaces, nativeMap, selectedId, position,
    favorites: places.favorites, toggleFavorite: places.toggleFavorite,
    pinAction, following, route, routeTarget, choices, overlay, activeScheduleId,
    mappedBills, showingBills, expanded, selectedCell, closeBills, switchCampus
  })
  const { clearSelection, selectPlace, closePinAction, closeRoute, planRoute } = selection
  const calendar = useMapSchedule({
    schedule, campus, nativeMap, atlas, overlay, following, activeScheduleId,
    pinAction, choices, routeTarget, location: mapLocation, position,
    showingBills, closeBills, switchCampus, closePinAction, clearSelection, selectPlace
  })
  const { scheduleVisible, showSchedule, scheduleCards, activeSchedule, timelineOpen } = calendar

  function onMarkerTap(event) {
    const id = Number(event.detail?.markerId)
    selectPlace(campusPlaces.value.find(place => place.id === id))
  }

  function choose(choice) {
    choices.value = []
    if (choice.item) calendar.openSchedulePin(choice.item)
    else if (choice.nearby) planRoute(choice.place)
    else selectPlace(choice.place)
  }

  const activeBills = computed(() => {
    if (!pinAction.value) return []
    const group = mappedBills.value.groups.find((item) => item.id === selectedId.value)
    return group?.records || []
  })
  const { insets, measurePanels } = useMapLayout(focusAfterLayout, appSettings.railDirection)

  function openSearch() {
    closeRoute()
    closeBills()
    overlay.value = keyword.value || category.value !== '全部' ? 'results' : ''
    choices.value = []
    clearSelection()
  }

  function toggleOverlay(name) {
    closeRoute()
    choices.value = []
    closePinAction()
    overlay.value = overlay.value === name ? '' : name
  }

  function focusAfterLayout() {
    if (pinAction.value) return selection.alignBubble()
    if (route.value.length) return atlas.value?.fitPoints(route.value)
    if (selectedCell.value) return
    if (following.value && mapLocation.value) atlas.value?.focus(mapLocation.value)
    else if (showingBills.value) atlas.value?.fitPoints(mappedBills.value.groups)
    else if (activeSchedule.value?.place) atlas.value?.focus(activeSchedule.value.place)
    else if (activePlace.value) atlas.value?.focus(activePlace.value)
  }

  watch(
    [routeTarget, route, choices, timelineOpen, scheduleVisible, overlay, expanded,
      locationHeadline, locationDetail, billLayer, billPeriod, selectedCell,
      activeScheduleId, () => scheduleCards.value.length, () => Boolean(pinAction.value),
      () => showingBills.value && mappedBills.value.groups.length,
      appSettings.railDirection],
    measurePanels
  )

  watch([keyword, category], () => {
    if (showingBills.value || routeTarget.value) return
    clearSelection()
    if (keyword.value || category.value !== '全部') {
      following.value = false
      overlay.value = 'results'
      const places = filteredPlaces.value
      if (keyword.value && places.length) selectedId.value = places[0].id
      if (places.length) nextTick(() => atlas.value?.fitPoints(keyword.value ? places.slice(0, 1) : places))
    } else {
      if (overlay.value === 'results') overlay.value = ''
      nextTick(gps.showOverview)
    }
  })
  watch(nativeMap, (enabled) => {
    if (!enabled) return
    closeRoute()
    choices.value = []
    closeBills()
    closePinAction()
    if (showSchedule.value)
      uni.showToast({ title: '道路地图暂不显示日程图层，切回校园详图可见', icon: 'none' })
  })
  uni.$on('campus-route', planRoute)
  onUnmounted(() => uni.$off('campus-route', planRoute))
  onShow(() => {
    const savedCampus = readStoredCampus()
    if (savedCampus !== campus.value) applyCampus(savedCampus)
    bills.reloadBills()

    const shortcut = consumeTabShortcut('map')
    if (shortcut) clearSelection()
    calendar.restoreSchedule(shortcut)
    if (!shortcut) return
    if (shortcut.action === 'route') return planRoute(shortcut.place)
    if (shortcut.action === 'shuttle') overlay.value = 'shuttle'
    if (shortcut.action === 'places') {
      closeBills()
      category.value = '全部'
      keyword.value = shortcut.keyword || ''
      nextTick(() => selectPlace(filteredPlaces.value[0]))
    }
    if (shortcut.action === 'bill-place') {
      const place = bills.locateBill(shortcut)
      if (!place) return
      nativeMap.value = false
      expanded.value = false
      if (place.campus !== campus.value) switchCampus(place.campus)
      nextTick(() => selectPlace(place))
    }
  })

  function leaveMap() {
    closeRoute()
    choices.value = []
    gps.stopLocation()
    calendar.stopScheduleClock()
    overlay.value = ''
  }
  onHide(leaveMap)
  onUnmounted(leaveMap)

  function applyCampus(key, preserveQuery = false) {
    closeRoute()
    choices.value = []
    const savedKeyword = keyword.value
    const savedCategory = category.value
    campus.value = key
    Object.assign(mapCenter, CAMPUS_META[key])
    clearFilters()
    clearSelection()
    if (preserveQuery) {
      keyword.value = savedKeyword
      category.value = savedCategory
    }
    following.value = false
    activeScheduleId.value = ''
  }
  function switchCampus(key) {
    overlay.value = ''
    if (key === campus.value) return
    if (!setStorage(STORAGE_KEYS.MAP_CAMPUS, key))
      return uni.showToast({ title: '校区保存失败，请重试', icon: 'none' })
    applyCampus(key, true)
  }
  function setCategory(cat) {
    closeRoute()
    closeBills()
    category.value = category.value === cat ? '全部' : cat
    overlay.value = ''
    following.value = false
  }
  function toggleBills() {
    closeRoute()
    choices.value = []
    if (showingBills.value) return closeBills()
    closePinAction()
    overlay.value = ''
    nativeMap.value = false
    following.value = false
    billLayer.value = 'bills'
    expanded.value = true
    nextTick(focusAfterLayout)
  }

  function closeBills() {
    if (!showingBills.value) return
    billLayer.value = 'places'
    expanded.value = false
    clearSelection()
  }

  function selectCell(cell) {
    clearSelection()
    selectedCell.value = cell
    expanded.value = true
  }

  function showPlaceBills() {
    const ids = activeBills.value.map((item) => item.id)
    closePinAction()
    bills.openBillRecords(ids)
  }

  function saveQuickLedger(payload) {
    if (pinAction.value && bills.savePinBill(pinAction.value, payload)) closePinAction()
  }

  function openLedgerDetail(payload) {
    if (!pinAction.value) return
    bills.editPinBill(pinAction.value, payload)
    closePinAction()
  }

  function copyShuttleLink() {
    uni.setClipboardData({
      data: SHUTTLE_URL,
      fail: () => uni.showToast({ title: '复制失败，请重试', icon: 'none' })
    })
  }

  return {
    atlas, overlay, labels, nativeMap, selectedId, following, insets, zoomLevel,
    pinAction, choices, routeTarget, route, expanded, activeBills,
    places: reactive(places),
    gps: reactive(gps),
    calendar: reactive(calendar),
    bills: reactive(bills),
    selection: reactive(selection),
    openSearch, toggleOverlay, switchCampus, setCategory, copyShuttleLink, onMarkerTap, choose,
    toggleBills, closeBills, selectCell, showPlaceBills, saveQuickLedger, openLedgerDetail
  }
}
