import { computed, reactive, ref, watch } from 'vue'
import {
  WEEKDAY_LABELS,
  WEEKDAY_SHORT,
  createDefaultSettings,
  dateKey,
  isValidDateKey,
  isoWeekday,
  normalizePeriods,
  periodRangeLabel,
  weekNumberFor
} from '@/utils/xmuSchedule'
import {
  EVENT_COLORS,
  conflictsFor,
  createEntry,
  normalizeEntry,
  normalizeWeeks,
  validateEntry,
  weeksToText
} from '@/utils/schedule'

export function useScheduleEditor(props, emit) {
  const kindOptions = [
    { key: 'class', label: '课程' },
    { key: 'exam', label: '考试' },
    { key: 'event', label: '活动' }
  ]
  const weekdayLabels = WEEKDAY_LABELS
  const weekdayShort = WEEKDAY_SHORT
  const eventColors = EVENT_COLORS

  const draft = reactive({})
  const weeksInput = ref(weeksToText(props.entry?.weeks))
  const submitted = ref(false)

  function replaceDraft(next) {
    const normalized = normalizeEntry(next) || createEntry('class')
    for (const key of Object.keys(draft)) delete draft[key]
    Object.assign(draft, normalized)
    weeksInput.value = weeksToText(draft.weeks)
  }

  watch(
    () => props.entry,
    (entry) => {
      submitted.value = false
      replaceDraft(entry)
    },
    { immediate: true }
  )

  const periods = computed(() =>
    normalizePeriods(props.settings?.periods?.length ? props.settings.periods : createDefaultSettings().periods)
  )
  const periodOptions = computed(() =>
    periods.value.map((period) => `第${period.index}节 ${period.start}-${period.end}`)
  )
  const startPeriodIndex = computed(() => {
    const index = periods.value.findIndex((period) => period.index === draft.startPeriod)
    return index < 0 ? 0 : index
  })
  const endPeriodIndex = computed(() => {
    const index = periods.value.findIndex((period) => period.index === draft.endPeriod)
    return index < 0 ? startPeriodIndex.value : index
  })
  const weekdayIndex = computed(() => Math.max(0, Number(draft.weekday || 1) - 1))
  const periodSummary = computed(() => {
    const start = periods.value[startPeriodIndex.value]
    const end = periods.value[endPeriodIndex.value] || start
    if (!start || !end) return ''
    return `${periodRangeLabel(start.index, end.index)} · ${start.start}-${end.end}`
  })

  const normalizedDraft = computed(() =>
    normalizeEntry({
      ...draft,
      weeks: normalizeWeeks(weeksInput.value)
    })
  )
  const errors = computed(() => validateEntry(normalizedDraft.value, props.settings))
  const conflicts = computed(() =>
    normalizedDraft.value?.kind === 'class'
      ? conflictsFor(normalizedDraft.value, props.entries)
      : []
  )

  function baseDate() {
    return props.defaultDate && isValidDateKey(props.defaultDate)
      ? props.defaultDate
      : dateKey(new Date())
  }
  function defaultWeeksForDate(date) {
    const week = weekNumberFor(date, props.settings?.termStart)
    const end = Math.min(30, Math.max(16, week > 0 ? week : 16))
    return Array.from({ length: end }, (_, index) => index + 1)
  }

  function switchKind(kind) {
    if (props.mode === 'edit' || draft.kind === kind) return
    submitted.value = false
    const date = isValidDateKey(draft.date) ? draft.date : baseDate()
    const patch = {
      id: draft.id,
      title: draft.title,
      locationText: draft.locationText,
      note: draft.note
    }
    if (kind === 'class') {
      patch.weekday = isoWeekday(date)
      patch.weeks = defaultWeeksForDate(date)
    } else {
      patch.date = date
    }
    replaceDraft(createEntry(kind, patch, new Date()))
  }
  function applyWeeks() {
    draft.weeks = normalizeWeeks(weeksInput.value)
    weeksInput.value = weeksToText(draft.weeks)
  }
  function onWeekdayChange(event) {
    draft.weekday = Number(event.detail.value) + 1
  }
  function onStartPeriodChange(event) {
    const period = periods.value[Number(event.detail.value)]
    if (!period) return
    draft.startPeriod = period.index
    if (Number(draft.endPeriod) < period.index) draft.endPeriod = period.index
  }
  function onEndPeriodChange(event) {
    const period = periods.value[Number(event.detail.value)]
    if (!period) return
    if (period.index < Number(draft.startPeriod)) {
      draft.startPeriod = period.index
      draft.endPeriod = period.index
      return
    }
    draft.endPeriod = period.index
  }
  function toggleAllDay() {
    draft.allDay = !draft.allDay
    if (draft.allDay) {
      draft.startTime = '00:00'
      draft.endTime = '23:59'
    } else if (draft.startTime === '00:00' || draft.endTime === '23:59') {
      draft.startTime = '19:00'
      draft.endTime = '20:30'
    }
  }
  function save() {
    submitted.value = true
    applyWeeks()
    const entry = normalizedDraft.value
    const problems = validateEntry(entry, props.settings)
    if (problems.length) {
      uni.showToast({ title: problems[0], icon: 'none' })
      return
    }
    if (conflicts.value.length) {
      const conflict = conflicts.value[0]
      const opponent = conflict.aId === entry.id ? conflict.bTitle : conflict.aTitle
      uni.showModal({
        title: '时间冲突',
        content: `与「${opponent}」在周${weekdayShort[conflict.weekday - 1]} ${conflict.periodText} 重叠，仍要保存吗？`,
        success: (result) => {
          if (result.confirm) emit('save', entry)
        }
      })
      return
    }
    emit('save', entry)
  }
  function confirmDelete() {
    uni.showModal({
      title: '删除日程',
      content: `确定删除「${draft.title || '未命名'}」吗？`,
      success: (result) => {
        if (result.confirm) emit('delete', { id: draft.id })
      }
    })
  }

  function pickDateH5() {
    // #ifdef H5
    if (typeof document === 'undefined') return
    const input = document.createElement('input')
    input.type = 'date'
    input.value = isValidDateKey(draft.date) ? draft.date : baseDate()
    input.style.position = 'fixed'
    input.style.opacity = '0'
    input.style.pointerEvents = 'none'
    const cleanup = () => setTimeout(() => input.remove(), 300)
    input.addEventListener('change', () => {
      if (input.value) draft.date = input.value
      cleanup()
    })
    input.addEventListener('blur', cleanup, { once: true })
    document.body.appendChild(input)
    try {
      if (typeof input.showPicker === 'function') input.showPicker()
      else input.click()
    } catch {
      input.click()
    }
    // #endif
  }

  function toggleArchive() {
    emit('save', { ...normalizedDraft.value, archived: !draft.archived })
  }

  return {
    draft, weeksInput, submitted, errors, conflicts, kindOptions, weekdayLabels, weekdayShort,
    eventColors, periodOptions, startPeriodIndex, endPeriodIndex, weekdayIndex, periodSummary,
    switchKind, applyWeeks, onWeekdayChange, onStartPeriodChange, onEndPeriodChange,
    toggleAllDay, save, confirmDelete, toggleArchive, pickDateH5
  }
}
