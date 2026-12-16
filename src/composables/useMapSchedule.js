import { computed, nextTick, ref, watch } from 'vue'
import { createEntry, occurrenceStatus } from '@/utils/schedule'
import { dateKey } from '@/utils/xmuSchedule'
import { getTodayStr, isValidDate } from '@/utils/ledger'
import { filterSchedule, schedulePin } from '@/utils/mapLayers'

export function useMapSchedule({
  campus, nativeMap, atlas, overlay, following, pinAction, choices, routeTarget,
  schedule, activeScheduleId, position, location, showingBills, closeBills, closePinAction,
  clearSelection, switchCampus, selectPlace
}) {
  const {
    entries: scheduleEntries,
    settings: scheduleSettings,
    now: scheduleNow,
    dates, selectedDate, weekOccurrences, shiftWeek, goToday, dayOccurrences, upcomingOccurrences,
    reload: reloadSchedule,
    selectDate: selectScheduleDate,
    startClock: startScheduleClock,
    stopClock: stopScheduleClock,
    upsert: upsertSchedule
  } = schedule
  const showSchedule = ref(true)
  const editorOpen = ref(false)
  const editorEntry = ref(null)
  const period = ref(0)
  const kind = ref('')
  const timelineOpen = ref(false)
  const scheduleVisible = computed(() =>
    showSchedule.value && !showingBills.value && !nativeMap.value && !routeTarget.value)
  const examDates = computed(() =>
    weekOccurrences.value.filter(item => item.kind === 'exam').map(item => item.date))
  const items = computed(() => {
    const filtered = filterSchedule(dayOccurrences.value, kind.value, period.value, scheduleSettings.value)
    return filtered.map(item => {
      if (!item.followLocation || !location.value) return item
      const place = { ...position.value, ...location.value, campus: campus.value, name: '我的位置', freePoint: true }
      return { ...item, place }
    })
  })
  const activeSchedule = computed(() =>
    items.value.find(item => item.id === activeScheduleId.value) ||
    upcomingOccurrences.value.find(item => item.id === activeScheduleId.value))
  const schedulePins = computed(() => !scheduleVisible.value ? [] : items.value
    .filter(item => item.place?.campus === campus.value &&
      Number.isFinite(item.place.x) && Number.isFinite(item.place.y))
    .map(item => schedulePin(item, scheduleNow.value, activeScheduleId.value)))

  const scheduleCards = computed(() => {
    if (!scheduleVisible.value || choices.value.length) return []
    if (activeSchedule.value) return [activeSchedule.value]
    return upcomingOccurrences.value.map(item => {
      if (!item.followLocation || !location.value) return item
      const place = { ...position.value, ...location.value, campus: campus.value, name: '我的位置', freePoint: true }
      return { ...item, place }
    })
  })

  watch([selectedDate, period, kind], () => {
    activeScheduleId.value = ''
  }, { flush: 'sync' })

  function restoreSchedule(shortcut) {
    reloadSchedule()
    startScheduleClock()
    if (shortcut || !timelineOpen.value) selectScheduleDate(shortcut?.date || dateKey(new Date()))
    activeScheduleId.value = ''
    if (shortcut?.action !== 'nextclass') return
    period.value = 0
    kind.value = ''
    const item = items.value.find(row => row.id === shortcut.entryId)
    if (item) openSchedulePin(item)
    else uni.showToast({ title: '当天未找到待办日程', icon: 'none' })
  }

  function toggleSchedule() {
    const wasVisible = scheduleVisible.value
    closeBills()
    closePinAction()
    nativeMap.value = false
    showSchedule.value = !wasVisible
    overlay.value = ''
  }

  function openSchedulePin(pin) {
    const allItems = [...items.value, ...upcomingOccurrences.value]
    if (pin.ids) {
      choices.value = allItems.filter(item => pin.ids.includes(item.id)).map(item => ({
        id: item.id, item, label: item.timeText + ' · ' + item.title
      }))
      return
    }
    const item = allItems.find((entry) => entry.id === pin.id)
    if (!item) return
    if (item.date && item.date !== selectedDate.value) selectScheduleDate(item.date)
    closeBills()
    clearSelection()
    nativeMap.value = false
    showSchedule.value = true
    overlay.value = ''
    following.value = false
    if (item.place?.campus && item.place.campus !== campus.value) switchCampus(item.place.campus)
    activeScheduleId.value = item.id
    if (item.place) nextTick(() => atlas.value?.focus(item.place))
  }
  function showSchedulePlace(item) {
    if (!item?.place) return
    activeScheduleId.value = ''
    if (item.place.campus && item.place.campus !== campus.value) switchCampus(item.place.campus)
    nextTick(() => selectPlace(item.place))
  }
  function completeScheduleItem(item) {
    if (!item) return
    const entry = scheduleEntries.value.find((row) => row.id === item.id)
    if (!entry) return
    const date = item.date || entry.date
    if (!date) return
    const completedDates = [...new Set([...(entry.completedDates || []), date])]
    const result = upsertSchedule({ ...entry, completedDates, updatedAt: Date.now() })
    if (!result.ok) {
      uni.showToast({ title: result.errors?.[0] || '标记失败', icon: 'none' })
      return
    }
    activeScheduleId.value = ''
    uni.showToast({ title: '已标记完成', icon: 'success' })
    reloadSchedule()
  }

  function quickScheduleEntry(action, payload = {}) {
    const place = action.place
    return createEntry('event', {
      title: String(payload.title ?? '').trim() || place?.name || '',
      locationText: place?.name || '自选位置',
      freePoint: !place && action.coords ? {
        ...action.coords, x: action.nx, y: action.ny, campus: campus.value
      } : null,
      placeId: place?.id ?? null,
      date: isValidDate(payload.date) ? payload.date : getTodayStr(),
      startTime: payload.startTime || '09:00',
      endTime: payload.endTime || '10:00',
      note: place ? `地图选点：${place.name}` : '地图选点'
    })
  }

  function saveQuickSchedule(payload) {
    if (pinAction.value) handleScheduleSave(quickScheduleEntry(pinAction.value, payload))
  }

  function openScheduleDetail(payload) {
    const action = pinAction.value
    if (!action) return
    editorEntry.value = quickScheduleEntry(action, payload)
    editorOpen.value = true
    pinAction.value = null
  }

  function handleScheduleSave(entry) {
    const result = upsertSchedule(entry)
    if (!result.ok) {
      uni.showToast({ title: result.errors?.[0] || '保存失败', icon: 'none' })
      return
    }
    editorOpen.value = false
    closePinAction()
    showSchedule.value = true
    uni.showToast({ title: '已添加日程', icon: 'success' })
    if (result.entry?.date && result.entry.date === dateKey(new Date())) {
      selectScheduleDate(result.entry.date)
    }
    reloadSchedule()
  }
  return {
    scheduleEntries, scheduleSettings, scheduleNow, scheduleVisible, schedulePins, scheduleCards,
    activeScheduleId, activeSchedule, showSchedule, editorOpen, editorEntry,
    dates, selectedDate, shiftWeek, goToday, selectScheduleDate, examDates,
    period, kind, timelineOpen, openSchedulePin, showSchedulePlace, completeScheduleItem,
    toggleSchedule, handleScheduleSave, openScheduleDetail, saveQuickSchedule, restoreSchedule,
    stopScheduleClock
  }
}
