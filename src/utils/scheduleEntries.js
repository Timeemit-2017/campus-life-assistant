import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'
import {
  addDays, dateKey, isoWeekday, isValidDateKey, isValidTime, normalizeSettings
} from './xmuSchedule.js'

export const EVENT_ICONS = Object.freeze({
  calendar: '活动', book: '自习', sport: '运动', food: '聚餐', school: '会议',
  walk: '散步', bus: '出行', compass: '探索', star: '社团', flag: '比赛',
  bag: '购物', wallet: '兼职', cross: '就医', bed: '休息', list: '待办',
  layers: '资料', route: '实践', search: '调研', target: '训练', pin: '签到',
  plus: '志愿服务'
})

function eventFields(raw) {
  const point = raw.freePoint
  const valid = point && ['siming', 'xiangan'].includes(point.campus) &&
    [point.x, point.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1) &&
    Number.isFinite(point.lat) && Number.isFinite(point.lng)
  return {
    icon: Object.prototype.hasOwnProperty.call(EVENT_ICONS, raw.icon) ? raw.icon : 'calendar',
    archived: raw.archived === true,
    followLocation: raw.followLocation === true,
    freePoint: valid ? {
      campus: point.campus, x: point.x, y: point.y, lat: point.lat, lng: point.lng
    } : null,
    billIds: Array.isArray(raw.billIds)
      ? [...new Set(raw.billIds.filter(id => typeof id === 'string' || Number.isInteger(id)))]
      : []
  }
}

export const SCHEDULE_KINDS = Object.freeze(['class', 'exam', 'event'])

export const KIND_META = Object.freeze({
  class: { label: '课程', color: '#4f6d85', background: '#e4ecf2' },
  exam: { label: '考试', color: '#9e5b5b', background: '#efe1e1' },
  event: { label: '活动', color: '#6e6a86', background: '#e3e1ec' }
})

export const EVENT_COLORS = Object.freeze(['#6e6a86', '#4f6d85', '#5a7a70', '#8a6b52', '#9e5b5b'])

export function kindMeta(kind) {
  return KIND_META[kind] || KIND_META.event
}

export function makeId(kind = 'schedule') {
  return `${kind}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

export function loadScheduleSettings() {
  return normalizeSettings(getStorage(STORAGE_KEYS.SCHEDULE_SETTINGS, null))
}

export function saveScheduleSettings(settings) {
  return setStorage(STORAGE_KEYS.SCHEDULE_SETTINGS, normalizeSettings(settings))
}

export function loadScheduleEntries() {
  const list = getStorage(STORAGE_KEYS.SCHEDULE_ENTRIES, [])
  if (!Array.isArray(list)) return []
  return list.map(normalizeEntry).filter(Boolean)
}

export function saveScheduleEntries(entries) {
  if (!Array.isArray(entries)) return false
  return setStorage(STORAGE_KEYS.SCHEDULE_ENTRIES, entries.map(normalizeEntry).filter(Boolean))
}

export function normalizeShift(raw) {
  if (!raw || typeof raw !== 'object') return null
  const mode = raw.mode === 'move' ? 'move' : 'copy'
  if (!isValidDateKey(raw.sourceDate) || !isValidDateKey(raw.targetDate)) return null
  if (raw.sourceDate === raw.targetDate) return null
  const classIds = Array.isArray(raw.classIds)
    ? [...new Set(raw.classIds.filter((id) => typeof id === 'string' && id))]
    : []
  if (!classIds.length) return null
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : makeId('shift'),
    mode,
    sourceDate: raw.sourceDate,
    targetDate: raw.targetDate,
    classIds,
    createdAt: Number(raw.createdAt) || Date.now()
  }
}

export function loadScheduleShifts() {
  const list = getStorage(STORAGE_KEYS.SCHEDULE_SHIFTS, [])
  if (!Array.isArray(list)) return []
  return list.map(normalizeShift).filter(Boolean)
}

export function saveScheduleShifts(shifts) {
  if (!Array.isArray(shifts)) return false
  return setStorage(STORAGE_KEYS.SCHEDULE_SHIFTS, shifts.map(normalizeShift).filter(Boolean))
}

/** 把 "1-16周" / "1,3,5" / "1-16单" / 数组统一为周次数组。 */
export function normalizeWeeks(value) {
  const tokens = Array.isArray(value)
    ? value.map((item) => String(item))
    : String(value ?? '').split(/[,，、;；/\s]+/)
  let parity = null
  const weeks = new Set()
  for (const token of tokens) {
    let text = String(token).trim()
    if (!text) continue
    if (text.includes('单')) parity = 'odd'
    else if (text.includes('双')) parity = 'even'
    text = text.replace(/[单双周第次]/g, '')
    const matched = /^(\d+)(?:\s*[-~至]\s*(\d+))?$/.exec(text)
    if (!matched) continue
    let start = Number(matched[1])
    let end = matched[2] ? Number(matched[2]) : start
    if (start > end) [start, end] = [end, start]
    for (let week = Math.max(1, start); week <= Math.min(30, end); week += 1) {
      if (parity === 'odd' && week % 2 === 0) continue
      if (parity === 'even' && week % 2 === 1) continue
      weeks.add(week)
    }
  }
  return [...weeks].sort((a, b) => a - b)
}

export function weeksToText(weeks) {
  if (!Array.isArray(weeks) || !weeks.length) return ''
  const sorted = [...new Set(weeks)].sort((a, b) => a - b)
  const groups = []
  let start = sorted[0]
  let previous = sorted[0]
  for (let index = 1; index <= sorted.length; index += 1) {
    const current = sorted[index]
    if (current === previous + 1) {
      previous = current
      continue
    }
    groups.push(start === previous ? `${start}` : `${start}-${previous}`)
    start = current
    previous = current
  }
  return `${groups.join(',')}周`
}

/** 把 "1-2节" / [1, 2] / { start, end } 统一为起止节次。 */
export function normalizePeriodRange(value) {
  if (Array.isArray(value)) {
    const start = Number(value[0])
    const end = Number(value[1] ?? value[0])
    return sortPeriods(start, end)
  }
  if (value && typeof value === 'object') {
    return sortPeriods(Number(value.startPeriod ?? value.start), Number(value.endPeriod ?? value.end))
  }
  const matched = /^(\d+)(?:\s*[-~至]\s*(\d+))?/.exec(String(value ?? '').trim())
  if (!matched) return { startPeriod: 1, endPeriod: 1 }
  return sortPeriods(Number(matched[1]), matched[2] ? Number(matched[2]) : Number(matched[1]))
}

function sortPeriods(start, end) {
  if (!Number.isInteger(start) || start < 1) start = 1
  if (!Number.isInteger(end) || end < 1) end = start
  if (end < start) [start, end] = [end, start]
  return { startPeriod: start, endPeriod: end }
}

// 留空继承全局提醒；显式填 0 则关闭该项的常规提醒。
export function normalizeReminderMinutes(value) {
  if (value == null || String(value).trim() === '') return null
  const minutes = Number(value)
  return Number.isFinite(minutes) ? Math.min(240, Math.max(0, Math.round(minutes))) : null
}

export function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  const kind = SCHEDULE_KINDS.includes(raw.kind) ? raw.kind : 'event'
  const entry = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : makeId(kind),
    kind,
    title: String(raw.title || '').trim(),
    teacher: String(raw.teacher || '').trim(),
    locationText: String(raw.locationText || '').trim(),
    placeId: raw.placeId ?? null,
    placeName: String(raw.placeName || ''),
    campus: raw.campus === 'xiangan' ? 'xiangan' : raw.campus === 'siming' ? 'siming' : '',
    note: String(raw.note || '').trim(),
    reminderMinutes: normalizeReminderMinutes(raw.reminderMinutes),
    color: EVENT_COLORS.includes(raw.color) ? raw.color : '',
    completedDates: Array.isArray(raw.completedDates)
      ? [...new Set(raw.completedDates.filter((key) => isValidDateKey(key)))]
      : [],
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now()
  }
  if (kind === 'event') Object.assign(entry, eventFields(raw))
  if (kind === 'class') {
    const range = normalizePeriodRange(raw)
    entry.weeks = normalizeWeeks(raw.weeks)
    entry.weekday = Math.min(7, Math.max(1, Number(raw.weekday) || 1))
    entry.startPeriod = range.startPeriod
    entry.endPeriod = range.endPeriod
  } else {
    entry.date = isValidDateKey(raw.date) ? raw.date : dateKey(new Date())
    entry.startTime = isValidTime(raw.startTime) ? raw.startTime : '09:00'
    entry.endTime = isValidTime(raw.endTime) ? raw.endTime : '10:00'
    entry.allDay = kind === 'event' && Boolean(raw.allDay)
    entry.repeatWeekly = kind === 'event' && Boolean(raw.repeatWeekly)
    if (entry.allDay) {
      entry.startTime = '00:00'
      entry.endTime = '23:59'
    }
  }
  return entry
}

export function createEntry(kind = 'event', patch = {}, now = new Date()) {
  const today = dateKey(now)
  const base = {
    id: makeId(kind),
    kind,
    title: '',
    teacher: '',
    locationText: '',
    placeId: null,
    placeName: '',
    campus: '',
    note: '',
    color: '',
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
  if (kind === 'class') {
    return normalizeEntry({
      ...base,
      weekday: isoWeekday(today),
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      ...patch
    })
  }
  if (kind === 'exam') {
    return normalizeEntry({
      ...base,
      date: addDays(today, 7),
      startTime: '09:00',
      endTime: '11:00',
      ...patch
    })
  }
  return normalizeEntry({
    ...base,
    date: today,
    startTime: '19:00',
    endTime: '20:30',
    allDay: false,
    repeatWeekly: false,
    ...patch
  })
}
