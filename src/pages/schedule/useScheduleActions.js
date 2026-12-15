import { computed, ref } from 'vue'
import { createEntry, isShiftSource } from '@/utils/schedule'
import { showScheduleOnMap, switchAppTab } from '@/utils/navigation'
import { findPlaceById } from '@/utils/xmuMapData'

export function useScheduleActions(schedule) {
  const {
    settings, dayOccurrences, shifts, findEntry, selectDate, upsert, addShift, remove, updateSettings,
    fillSample, restoreBackup, importEntries
  } = schedule
  const viewMode = ref('week')
  const editorOpen = ref(false)
  const editorMode = ref('create')
  const editorEntry = ref(null)
  const settingsOpen = ref(false)
  const importOpen = ref(false)
  const shiftOpen = ref(false)
  const shiftPresetIds = ref([])

  function openCreate(kind = 'class') {
    editorEntry.value = createEntry(kind, {}, new Date())
    editorMode.value = 'create'
    editorOpen.value = true
  }

  function chooseCreate() {
    uni.showActionSheet({
      itemList: ['新增课程', '新增考试', '新增活动'],
      success: (result) => openCreate(['class', 'exam', 'event'][result.tapIndex]),
      fail: () => {}
    })
  }

  function openEdit(item) {
    // 日历中的日期和星期可能来自调课或每周重复，编辑器始终以原始日程为准。
    const entry = findEntry(item.id)
    if (!entry) {
      uni.showToast({ title: '该日程已不存在', icon: 'none' })
      return
    }
    editorEntry.value = entry
    editorMode.value = 'edit'
    editorOpen.value = true
  }

  function handleSave(entry) {
    const result = upsert(entry)
    if (!result.ok) {
      uni.showToast({ title: result.errors[0] || '保存失败', icon: 'none' })
      return
    }
    editorOpen.value = false
    if (result.entry.date && (editorMode.value === 'create' || result.entry.date !== editorEntry.value.date)) {
      selectDate(result.entry.date)
    }
    uni.showToast({ title: '已保存', icon: 'success' })
  }

  const dayClassIds = computed(() => dayOccurrences.value.filter(isShiftSource).map(item => item.id))

  function openShift(presetIds = []) {
    const ids = presetIds.length ? presetIds : dayClassIds.value
    if (!ids.length && !shifts.value.length) {
      uni.showToast({ title: '当前日期没有可调课程', icon: 'none' })
      return
    }
    shiftPresetIds.value = ids
    shiftOpen.value = true
  }

  function openShiftForItem(item) {
    openShift([item.id])
  }

  function handleShift({ mode, sourceDate, targetDate, classIds }) {
    if (!addShift({ mode, sourceDate, targetDate, classIds })) return
    shiftOpen.value = false
    selectDate(targetDate)
    viewMode.value = 'week'
    uni.showToast({
      title: `${mode === 'move' ? '移动' : '复制'} ${classIds.length} 门课程`,
      icon: 'success'
    })
  }

  function openExtra(item) {
    selectDate(item.date)
    openEdit(item)
  }

  function handleDelete({ id }) {
    if (!remove(id)) return
    editorOpen.value = false
    uni.showToast({ title: '已删除', icon: 'success' })
  }

  function handleSettingsSave(patch) {
    if (!updateSettings(patch)) return
    settingsOpen.value = false
    uni.showToast({ title: '设置已保存', icon: 'success' })
  }

  function useSample() {
    if (fillSample()) uni.showToast({ title: '已填入示例课表', icon: 'success' })
    viewMode.value = 'week'
  }

  function handleRestore(payload) {
    if (!restoreBackup(payload)) return
    settingsOpen.value = false
    viewMode.value = 'week'
    uni.showToast({ title: '已从云端恢复', icon: 'success' })
  }

  function handleImport({ entries: imported, mode, target = 'class', meta = null }) {
    const result = importEntries(imported, mode, target)
    if (!result) {
      uni.showToast({ title: '导入失败，请重试', icon: 'none' })
      return
    }
    let termUpdated = false
    if (meta?.termStart) {
      const autoMode = settings.value.termStartMode === 'auto'
      termUpdated = updateSettings({
        autoTermStart: meta.termStart,
        autoTermCode: meta.semester || settings.value.autoTermCode,
        autoTermSource: 'ICS'
      }) && autoMode
    }
    importOpen.value = false
    viewMode.value = 'week'
    if (target === 'exam') {
      const first = imported.find((entry) => entry.date)
      if (first?.date) selectDate(first.date)
    }
    const parts = [`导入 ${result.added} 条`]
    if (result.duplicates) parts.push(`跳过重复 ${result.duplicates} 条`)
    if (result.invalid) parts.push(`无效 ${result.invalid} 条`)
    if (termUpdated) parts.push('已更新开学日期')
    uni.showToast({ title: parts.join('，'), icon: 'none', duration: 2600 })
  }

  function showOnMap(item) {
    const place = item.place || (item.placeId ? findPlaceById(item.placeId) : null)
    if (!place) {
      uni.showToast({ title: '未匹配到校园地点，无法在地图显示', icon: 'none' })
      return
    }
    showScheduleOnMap(item)
  }

  function navigate(item) {
    const place = item.place || (item.placeId ? findPlaceById(item.placeId) : null)
    if (!place) {
      uni.showToast({ title: '未匹配到校园地点，无法导航', icon: 'none' })
      return
    }
    switchAppTab('map', { action: 'route', place })
  }

  return {
    viewMode, editorOpen, editorMode, editorEntry, settingsOpen, importOpen, shiftOpen, shiftPresetIds,
    chooseCreate, openEdit, handleSave, handleDelete, handleSettingsSave, handleRestore, handleImport,
    dayClassIds, openShift, openShiftForItem, handleShift, openExtra, showOnMap, navigate, useSample
  }
}
