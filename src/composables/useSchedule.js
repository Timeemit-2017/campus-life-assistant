import { computed, ref } from 'vue'
import { XMU_PLACES, findPlaceById } from '@/utils/xmuMapData'
import {
  addDays,
  dateKey,
  datesOfWeek,
  formatDateWithWeekday,
  formatWeekRange,
  normalizeSettings,
  startOfWeek,
  weekNumberFor
} from '@/utils/xmuSchedule'
import {
  attachPlaces,
  conflictsFor,
  createSampleEntries,
  findConflicts,
  findNextOccurrence,
  loadScheduleEntries,
  loadScheduleSettings,
  loadScheduleShifts,
  makeId,
  normalizeEntry,
  normalizeShift,
  occurrencesOn,
  reminderFor,
  saveScheduleEntries,
  saveScheduleSettings,
  saveScheduleShifts,
  validateEntry
} from '@/utils/schedule'
import { mergeImportedEntries } from '@/utils/scheduleImport'

function withPlace(item) {
  if (!item) return null
  return { ...item, place: item.placeId ? findPlaceById(item.placeId) : null }
}

/**
 * 日程页与地图页共享的响应式状态。
 * 数据源始终是本地存储，页面进入时调用 reload() 即可拿到其他页面的改动。
 */
export function useSchedule() {
  const settings = ref(loadScheduleSettings())
  const entries = ref(loadScheduleEntries())
  const shifts = ref(loadScheduleShifts())
  const selectedDate = ref(dateKey(new Date()))
  const now = ref(new Date())
  let timer = null

  const weekStart = computed(() => startOfWeek(selectedDate.value))
  const dates = computed(() => datesOfWeek(weekStart.value))
  const weekNumber = computed(() => weekNumberFor(selectedDate.value, settings.value.termStart))
  const weekRangeLabel = computed(() => formatWeekRange(weekStart.value))
  const dayLabel = computed(() => formatDateWithWeekday(selectedDate.value))
  const termStartLabel = computed(() => formatDateWithWeekday(settings.value.termStart))

  const weekOccurrences = computed(() =>
    dates.value.flatMap((key) =>
      occurrencesOn(key, entries.value, settings.value, shifts.value).map((item) => withPlace(item))
    )
  )
  const dayOccurrences = computed(() =>
    occurrencesOn(selectedDate.value, entries.value, settings.value, shifts.value).map((item) => withPlace(item))
  )
  const nextItem = computed(() => {
    const item = findNextOccurrence(entries.value, settings.value, now.value, 14, shifts.value)
    return withPlace(item)
  })
  const reminder = computed(() => reminderFor(nextItem.value, settings.value, now.value))
  const conflicts = computed(() => findConflicts(entries.value))

  function reload() {
    settings.value = loadScheduleSettings()
    entries.value = loadScheduleEntries()
    shifts.value = loadScheduleShifts()
  }

  function persist(next) {
    if (!saveScheduleEntries(next)) {
      uni.showToast({ title: '保存失败，请检查设备存储后重试', icon: 'none' })
      return false
    }
    entries.value = next
    return true
  }

  function upsert(raw) {
    const [entry] = attachPlaces([{ ...raw, updatedAt: Date.now() }], XMU_PLACES)
    if (!entry) return { ok: false, errors: ['数据格式有误，请重新填写'] }
    const errors = validateEntry(entry, settings.value)
    if (errors.length) return { ok: false, errors }
    const exists = entries.value.some((item) => item.id === entry.id)
    const next = exists
      ? entries.value.map((item) => (item.id === entry.id ? entry : item))
      : [...entries.value, entry]
    if (!persist(next)) return { ok: false, errors: ['保存失败，请检查设备存储'] }
    return { ok: true, entry }
  }

  function remove(id) {
    return persist(entries.value.filter((entry) => entry.id !== id))
  }

  function conflictsForDraft(raw) {
    const [entry] = attachPlaces([raw], XMU_PLACES)
    return entry ? conflictsFor(entry, entries.value) : []
  }

  function fillSample() {
    const sample = attachPlaces(createSampleEntries(new Date()), XMU_PLACES)
    const existing = new Set(entries.value.map((entry) => entry.id))
    const fresh = sample.filter((entry) => !existing.has(entry.id))
    return persist([...entries.value, ...fresh])
  }

  function addShift(payload) {
    const shift = normalizeShift({
      ...payload,
      id: payload?.id || makeId('shift'),
      createdAt: Date.now()
    })
    if (!shift) {
      uni.showToast({ title: '调课信息不完整', icon: 'none' })
      return false
    }
    const duplicate = shifts.value.some(
      (item) =>
        item.mode === shift.mode &&
        item.sourceDate === shift.sourceDate &&
        item.targetDate === shift.targetDate &&
        item.classIds.length === shift.classIds.length &&
        item.classIds.every((id) => shift.classIds.includes(id))
    )
    if (duplicate) {
      uni.showToast({ title: '相同的调课记录已存在', icon: 'none' })
      return false
    }
    const next = [...shifts.value, shift]
    if (!saveScheduleShifts(next)) {
      uni.showToast({ title: '调课保存失败，请重试', icon: 'none' })
      return false
    }
    shifts.value = next
    return true
  }

  function removeShift(id) {
    const next = shifts.value.filter((item) => item.id !== id)
    if (!saveScheduleShifts(next)) {
      uni.showToast({ title: '撤销失败，请重试', icon: 'none' })
      return false
    }
    shifts.value = next
    return true
  }

  /**
   * 导入教务课表：补齐地点匹配、过滤非法行，再按 merge/replace 合并。
   * 返回 null 表示完全失败；否则返回新增/重复/无效计数，供页面提示。
   */
  function importEntries(imported, mode = 'merge', replaceKind = 'class') {
    if (!Array.isArray(imported) || !imported.length) return null
    const prepared = attachPlaces(
      imported.map((entry) => {
        const kind = ['class', 'exam', 'event'].includes(entry.kind) ? entry.kind : 'class'
        return { ...entry, kind, id: entry.id || makeId(kind) }
      }),
      XMU_PLACES
    )
    const valid = []
    let invalid = 0
    for (const entry of prepared) {
      if (validateEntry(entry, settings.value).length) invalid += 1
      else valid.push(entry)
    }
    if (!valid.length) return { added: 0, duplicates: 0, invalid }
    const merged = mergeImportedEntries(entries.value, valid, mode, replaceKind)
    if (!persist(merged.entries)) return null
    return { added: merged.added, duplicates: merged.duplicates, invalid }
  }

  function restoreBackup(payload) {
    const entriesNext = Array.isArray(payload?.entries)
      ? payload.entries.map(normalizeEntry).filter(Boolean).slice(0, 500)
      : []
    const settingsNext = normalizeSettings(payload?.settings)
    if (!saveScheduleEntries(entriesNext)) {
      uni.showToast({ title: '恢复失败：本地存储写入失败', icon: 'none' })
      return false
    }
    if (!saveScheduleSettings(settingsNext)) {
      uni.showToast({ title: '恢复失败：设置写入失败', icon: 'none' })
      return false
    }
    settings.value = loadScheduleSettings()
    entries.value = loadScheduleEntries()
    shifts.value = loadScheduleShifts()
    return true
  }

  function updateSettings(patch) {
    const saved = saveScheduleSettings({ ...settings.value, ...patch })
    if (!saved) {
      uni.showToast({ title: '设置保存失败，请重试', icon: 'none' })
      return false
    }
    settings.value = loadScheduleSettings()
    return true
  }

  function selectDate(key) {
    if (key) selectedDate.value = key
  }
  function shiftWeek(amount) {
    selectedDate.value = addDays(selectedDate.value, amount * 7)
  }
  function goToday() {
    selectedDate.value = dateKey(new Date())
  }
  function startClock() {
    if (timer) return
    now.value = new Date()
    timer = setInterval(() => {
      now.value = new Date()
    }, 30000)
  }
  function stopClock() {
    if (!timer) return
    clearInterval(timer)
    timer = null
  }
  function findEntry(id) {
    return entries.value.find((entry) => entry.id === id) || null
  }

  return {
    settings,
    entries,
    shifts,
    selectedDate,
    now,
    weekStart,
    dates,
    weekNumber,
    weekRangeLabel,
    dayLabel,
    termStartLabel,
    weekOccurrences,
    dayOccurrences,
    nextItem,
    reminder,
    conflicts,
    reload,
    upsert,
    remove,
    conflictsForDraft,
    fillSample,
    addShift,
    removeShift,
    importEntries,
    restoreBackup,
    updateSettings,
    selectDate,
    shiftWeek,
    goToday,
    startClock,
    stopClock,
    findEntry
  }
}
