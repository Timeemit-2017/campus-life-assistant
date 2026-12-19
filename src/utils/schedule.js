/**
 * 日程数据层：课表 / 考试 / 自定义活动。
 *
 * 设计约束：
 * - 纯函数优先，不直接依赖页面或小程序 API，便于单元测试；
 * - 校园地点匹配由调用方传入 POI 列表，避免把 400+ 条数据耦合进逻辑层；
 * - 所有时间按本地时区处理，周次以“开学第一周周一”为基准。
 */
import {
  WEEKDAY_LABELS,
  addDays,
  dateKey,
  diffDays,
  formatCountdown,
  isQuietTime,
  isValidDateKey,
  isoWeekday,
  parseDateKey,
  periodRangeLabel,
  periodWindow,
  startOfWeek,
  timeToMinutes,
  weekNumberFor
} from './xmuSchedule.js'

import { kindMeta, normalizeReminderMinutes } from './scheduleEntries.js'

export * from './scheduleEntries.js'
export { attachPlaces, matchPlace } from './schedulePlaces.js'
export { createSampleEntries } from './scheduleSamples.js'

function weeksOverlap(a, b) {
  const left = new Set(a || [])
  return (b || []).some((week) => left.has(week))
}

function periodsOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart <= bEnd && bStart <= aEnd
}

/** 课表冲突检测：同一天、同一周次且有节次重叠的课程。 */
export function findConflicts(entries = []) {
  const classes = entries.filter((entry) => entry.kind === 'class')
  const conflicts = []
  for (let index = 0; index < classes.length; index += 1) {
    for (let next = index + 1; next < classes.length; next += 1) {
      const a = classes[index]
      const b = classes[next]
      if (a.weekday !== b.weekday) continue
      if (!weeksOverlap(a.weeks, b.weeks)) continue
      if (!periodsOverlap(a.startPeriod, a.endPeriod, b.startPeriod, b.endPeriod)) continue
      conflicts.push({
        aId: a.id,
        bId: b.id,
        aTitle: a.title,
        bTitle: b.title,
        weekday: a.weekday,
        periodText: periodRangeLabel(
          Math.max(a.startPeriod, b.startPeriod),
          Math.min(a.endPeriod, b.endPeriod)
        )
      })
    }
  }
  return conflicts
}

export function conflictsFor(entry, entries = []) {
  if (!entry) return []
  const all = [...entries.filter((item) => item.id !== entry.id), entry]
  return findConflicts(all).filter(
    (conflict) => conflict.aId === entry.id || conflict.bId === entry.id
  )
}

function occurrenceFor(entry, key, settings) {
  if (entry.kind === 'class') {
    if (isoWeekday(key) !== entry.weekday) return null
    const week = weekNumberFor(key, settings.termStart)
    if (entry.weeks?.length && !entry.weeks.includes(week)) return null
    const window = periodWindow(entry.startPeriod, entry.endPeriod, settings)
    if (!window) return null
    return {
      ...entry,
      date: key,
      week,
      startTime: window.startTime,
      endTime: window.endTime,
      startMinutes: window.startMinutes,
      endMinutes: window.endMinutes,
      timeText: `${periodRangeLabel(entry.startPeriod, entry.endPeriod)} ${window.startTime}-${window.endTime}`
    }
  }

  if (entry.kind === 'exam') {
    if (entry.date !== key) return null
    const startMinutes = timeToMinutes(entry.startTime)
    const endMinutes = timeToMinutes(entry.endTime)
    if (startMinutes === null || endMinutes === null) return null
    return {
      ...entry,
      date: key,
      startMinutes,
      endMinutes,
      timeText: `${entry.startTime}-${entry.endTime}`
    }
  }

  if (entry.kind === 'event') {
    if (entry.archived) return null
    const matchesDate = entry.date === key
    const weekly =
      entry.repeatWeekly && entry.date && diffDays(entry.date, key) >= 0 && diffDays(entry.date, key) % 7 === 0
    if (!matchesDate && !weekly) return null
    const startMinutes = entry.allDay ? 0 : timeToMinutes(entry.startTime)
    const endMinutes = entry.allDay ? 1440 : timeToMinutes(entry.endTime)
    if (startMinutes === null || endMinutes === null) return null
    return {
      ...entry,
      date: key,
      startMinutes,
      endMinutes,
      timeText: entry.allDay ? '全天' : `${entry.startTime}-${entry.endTime}`
    }
  }

  return null
}

// 调课只指向原始课表上的某一天，调入的课程必须先撤销才能改期。
export function isShiftSource(item) {
  return item.kind === 'class' && !item.shifted
}

// 课程被删除、替换或换周后，历史记录只展示源日期仍有课的部分。
export function activeShifts(shifts, entries, settings) {
  const classes = new Map(entries.filter(isShiftSource).map(entry => [entry.id, entry]))
  return shifts.flatMap(shift => {
    const classIds = shift.classIds.filter(id => {
      const entry = classes.get(id)
      return entry && occurrenceFor(entry, shift.sourceDate, settings)
    })
    return classIds.length ? [{ ...shift, classIds }] : []
  })
}

/** 某一天的全部日程（课程按周次展开，考试/活动按日期展开，叠加调课记录）。 */
export function occurrencesOn(key, entries = [], settings, shifts = []) {
  if (!isValidDateKey(key)) return []
  let items = entries
    .map((entry) => occurrenceFor(entry, key, settings))
    .filter(Boolean)

  for (const shift of shifts) {
    if (shift.mode === 'move' && shift.sourceDate === key) {
      items = items.filter(
        (item) => item.kind !== 'class' || !shift.classIds.includes(item.id)
      )
    }
  }

  for (const shift of shifts) {
    if (shift.targetDate !== key) continue
    for (const id of shift.classIds) {
      const entry = entries.find((item) => item.id === id && item.kind === 'class')
      if (!entry) continue
      const source = occurrenceFor(entry, shift.sourceDate, settings)
      if (!source) continue
      const duplicated = items.some(
        (item) =>
          item.kind === 'class' &&
          item.id === id &&
          item.date === key &&
          item.shifted &&
          item.shiftId === shift.id
      )
      if (duplicated) continue
      items.push({
        ...source,
        date: key,
        weekday: isoWeekday(key),
        week: weekNumberFor(key, settings.termStart),
        shifted: true,
        shiftMode: shift.mode,
        shiftId: shift.id,
        shiftSourceDate: shift.sourceDate
      })
    }
  }

  return items.sort(
    (a, b) =>
      a.startMinutes - b.startMinutes ||
      kindMeta(a.kind).label.localeCompare(kindMeta(b.kind).label, 'zh-CN') ||
      a.title.localeCompare(b.title, 'zh-CN')
  )
}

export function isCompleted(item) {
  return Boolean(item.completed || item.completedDates?.includes(item.date))
}

function classOccurrenceDates(entry, settings) {
  const weeks = Array.isArray(entry.weeks) ? entry.weeks.filter(Number.isFinite) : []
  const weekday = Number(entry.weekday)
  if (!weeks.length || !isValidDateKey(settings?.termStart)) return []
  if (!(weekday >= 1 && weekday <= 7)) return []
  const start = startOfWeek(settings.termStart)
  return [...new Set(weeks)]
    .sort((a, b) => a - b)
    .map((week) => addDays(start, (week - 1) * 7 + (weekday - 1)))
}

function entryEndMs(entry) {
  if (!isValidDateKey(entry.date)) return null
  const date = parseDateKey(entry.date)
  if (!date) return null
  const endMinutes = entry.kind === 'event' && entry.allDay ? 1440 : timeToMinutes(entry.endTime)
  if (endMinutes === null) return null
  return date.getTime() + endMinutes * 60000
}

/**
 * 判断日程是否应归档：手动归档、已完成或已过期。
 * 返回归档原因，供清单过滤和已归档界面展示。
 */
export function entryArchiveInfo(entry, settings, now = new Date()) {
  if (!entry) return { archived: false, reason: '', label: '' }
  if (entry.archived === true) return { archived: true, reason: 'manual', label: '已归档' }

  const nowMs = now instanceof Date ? now.getTime() : Number(now)
  const completedDates = new Set(entry.completedDates || [])

  if (entry.kind === 'class') {
    const dates = classOccurrenceDates(entry, settings)
    if (dates.length && dates.every((date) => completedDates.has(date))) {
      return { archived: true, reason: 'completed', label: '已完成' }
    }
    const lastDate = dates[dates.length - 1]
    const window = periodWindow(entry.startPeriod, entry.endPeriod, settings)
    const lastDateValue = lastDate ? parseDateKey(lastDate) : null
    if (lastDateValue && window && Number.isFinite(nowMs)) {
      const endMs = lastDateValue.getTime() + window.endMinutes * 60000
      if (endMs <= nowMs) return { archived: true, reason: 'expired', label: '已过期' }
    }
    return { archived: false, reason: '', label: '' }
  }

  if (entry.kind === 'exam' || entry.kind === 'event') {
    // 每周重复活动会持续产生未来日程，除非手动归档，否则不算过期。
    if (entry.kind === 'event' && entry.repeatWeekly) {
      return { archived: false, reason: '', label: '' }
    }
    if (entry.completed === true || completedDates.has(entry.date)) {
      return { archived: true, reason: 'completed', label: '已完成' }
    }
    const endMs = entryEndMs(entry)
    if (endMs !== null && Number.isFinite(nowMs) && endMs <= nowMs) {
      return { archived: true, reason: 'expired', label: '已过期' }
    }
  }

  return { archived: false, reason: '', label: '' }
}

/** 把日程拆分为清单中的进行中条目与已归档条目。 */
export function partitionScheduleEntries(entries = [], settings, now = new Date()) {
  const active = []
  const archived = []
  for (const entry of entries) {
    if (!entry) continue
    const info = entryArchiveInfo(entry, settings, now)
    if (info.archived) {
      archived.push({ ...entry, archiveReason: info.reason, archiveLabel: info.label })
    } else {
      active.push(entry)
    }
  }
  return { active, archived }
}

/** 学期课表：忽略周次过滤，展示该日期的全部课程。 */
export function termCourseOccurrences(key, entries = [], settings) {
  if (!isValidDateKey(key)) return []
  const weekday = isoWeekday(key)
  const week = weekNumberFor(key, settings.termStart)
  return entries
    .filter((entry) => entry.kind === 'class' && entry.weekday === weekday)
    .map((entry) => {
      const window = periodWindow(entry.startPeriod, entry.endPeriod, settings)
      if (!window) return null
      return {
        ...entry,
        date: key,
        week,
        startTime: window.startTime,
        endTime: window.endTime,
        startMinutes: window.startMinutes,
        endMinutes: window.endMinutes,
        timeText: `${periodRangeLabel(entry.startPeriod, entry.endPeriod)} ${window.startTime}-${window.endTime}`
      }
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        a.startMinutes - b.startMinutes ||
        a.title.localeCompare(b.title, 'zh-CN')
    )
}

function occurrenceWindow(occurrence) {
  const date = parseDateKey(occurrence.date)
  const day = date ? date.getTime() : Date.now()
  return {
    start: day + occurrence.startMinutes * 60000,
    end: day + Math.max(occurrence.endMinutes, occurrence.startMinutes + 1) * 60000
  }
}

export function occurrenceStatus(occurrence, now = new Date()) {
  if (!occurrence) return { state: 'ended', minutesUntil: 0, minutesLeft: 0, label: '已结束' }
  const nowMs = now instanceof Date ? now.getTime() : Number(now)
  const { start, end } = occurrenceWindow(occurrence)
  if (nowMs >= start && nowMs < end) {
    const minutesLeft = Math.max(0, Math.ceil((end - nowMs) / 60000))
    return { state: 'ongoing', minutesUntil: 0, minutesLeft, label: '进行中' }
  }
  if (nowMs < start) {
    const minutesUntil = Math.max(0, Math.ceil((start - nowMs) / 60000))
    return { state: 'upcoming', minutesUntil, minutesLeft: minutesUntil, label: formatCountdown(minutesUntil) }
  }
  return { state: 'ended', minutesUntil: 0, minutesLeft: 0, label: '已结束' }
}

/**
 * 跨日期收集距离当前时间最近的若干未完成/未结束日程。
 * 用于地图左上角日程栏，避免“选中日期”决定日程栏内容。
 */
export function findUpcomingOccurrences(
  entries,
  settings,
  now = new Date(),
  days = 14,
  limit = 3,
  shifts = []
) {
  const today = dateKey(now)
  const nowMs = now.getTime()
  const result = []
  for (let offset = 0; offset < days && result.length < limit; offset += 1) {
    const key = addDays(today, offset)
    for (const occurrence of occurrencesOn(key, entries, settings, shifts)) {
      if (isCompleted(occurrence)) continue
      if (occurrenceWindow(occurrence).end <= nowMs) continue
      result.push({ ...occurrence, status: occurrenceStatus(occurrence, now) })
      if (result.length >= limit) break
    }
  }
  return result
}

/** 从当前时刻向后查找最近一项尚未结束的日程。 */
export function findNextOccurrence(entries, settings, now = new Date(), days = 14, shifts = []) {
  const today = dateKey(now)
  const nowMs = now.getTime()
  for (let offset = 0; offset < days; offset += 1) {
    const key = addDays(today, offset)
    const upcoming = occurrencesOn(key, entries, settings, shifts).filter(
      (occurrence) => !isCompleted(occurrence) && occurrenceWindow(occurrence).end > nowMs
    )
    if (upcoming.length) {
      const [next] = upcoming
      return { ...next, status: occurrenceStatus(next, now) }
    }
  }
  return null
}

/** 到点提醒：默认课程/考试提前 30 分钟，活动提前 15 分钟；考试额外覆盖提前一天。 */
export function reminderFor(item, settings, now = new Date()) {
  if (!item) return null
  const status = item.status || occurrenceStatus(item, now)
  if (status.state !== 'upcoming') return null
  const minutes = Number(settings?.reminderMinutes?.[item.kind]) || 0
  const fallback = item.kind === 'exam' ? Math.max(1440, minutes) : minutes
  const threshold = normalizeReminderMinutes(item.reminderMinutes) ?? fallback
  if (!threshold || status.minutesUntil > threshold) return null
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  if (isQuietTime(nowMinutes, settings?.quietHours)) return null
  return {
    item,
    kind: item.kind,
    minutes: status.minutesUntil,
    label: formatCountdown(status.minutesUntil),
    title: item.kind === 'exam' ? '考试提醒' : item.kind === 'class' ? '上课提醒' : '活动提醒'
  }
}

export function validateEntry(entry, settings) {
  const errors = []
  if (!entry || typeof entry !== 'object') return ['数据格式有误']
  if (!String(entry.title || '').trim()) errors.push('请填写名称')
  if (entry.kind === 'class') {
    if (!Number.isInteger(entry.weekday) || entry.weekday < 1 || entry.weekday > 7)
      errors.push('请选择上课星期')
    if (!Array.isArray(entry.weeks) || !entry.weeks.length)
      errors.push('请填写上课周次，例如「1-16周」')
    if (!periodWindow(entry.startPeriod, entry.endPeriod, settings))
      errors.push('节次时间无效，请检查节次表')
  }
  if (entry.kind === 'exam' || entry.kind === 'event') {
    if (!isValidDateKey(entry.date)) errors.push('请选择有效日期')
    if (!(entry.kind === 'event' && entry.allDay)) {
      const start = timeToMinutes(entry.startTime)
      const end = timeToMinutes(entry.endTime)
      if (start === null || end === null) errors.push('请选择有效的开始与结束时间')
      else if (end <= start) errors.push('结束时间需要晚于开始时间')
    }
  }
  return errors
}

export function weekdayLabel(weekday) {
  return WEEKDAY_LABELS[weekday - 1] || ''
}
