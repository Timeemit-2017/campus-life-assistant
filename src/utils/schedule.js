/**
 * 日程数据层：课表 / 考试 / 自定义活动。
 *
 * 设计约束：
 * - 纯函数优先，不直接依赖页面或小程序 API，便于单元测试；
 * - 校园地点匹配由调用方传入 POI 列表，避免把 400+ 条数据耦合进逻辑层；
 * - 所有时间按本地时区处理，周次以“开学第一周周一”为基准。
 */
import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'
import { normalizePlaceQuery, searchPlaces } from './map.js'
import {
  WEEKDAY_LABELS,
  addDays,
  dateKey,
  diffDays,
  formatCountdown,
  isQuietTime,
  isValidDateKey,
  isValidTime,
  isoWeekday,
  normalizeSettings,
  parseDateKey,
  periodRangeLabel,
  periodWindow,
  timeToMinutes,
  weekNumberFor
} from './xmuSchedule.js'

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
    for (let week = start; week <= end; week += 1) {
      if (week < 1 || week > 30) continue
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
    reminderMinutes: Number.isFinite(Number(raw.reminderMinutes))
      ? Math.min(240, Math.max(0, Math.round(Number(raw.reminderMinutes))))
      : null,
    color: EVENT_COLORS.includes(raw.color) ? raw.color : '',
    completedDates: Array.isArray(raw.completedDates)
      ? [...new Set(raw.completedDates.filter((key) => isValidDateKey(key)))]
      : [],
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now()
  }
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

/** 填写示例课表，方便在没有教务导出时体验“日程 → 地图”链路。 */
export function createSampleEntries(now = new Date()) {
  const today = dateKey(now)
  const startMinutes = now.getHours() * 60 + now.getMinutes() + 40
  const crossesDay = startMinutes >= 1440
  const eventDate = crossesDay ? addDays(today, 1) : today
  const eventStart = ((startMinutes % 1440) + 1440) % 1440
  return [
    {
      kind: 'class',
      title: '高等数学 A',
      teacher: '陈老师',
      locationText: '群贤二 404',
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      weeks: normalizeWeeks('1-16'),
      note: '示例课程，可在清单中编辑或删除'
    },
    {
      kind: 'class',
      title: '大学英语',
      teacher: '林老师',
      locationText: '庄汉水楼（南强二）301',
      weekday: 3,
      startPeriod: 3,
      endPeriod: 4,
      weeks: normalizeWeeks('1-16'),
      note: '示例课程，地点会自动匹配到校园 POI'
    },
    {
      kind: 'class',
      title: '数据结构',
      teacher: '王老师',
      locationText: '海韵教学楼 201',
      weekday: 5,
      startPeriod: 5,
      endPeriod: 6,
      weeks: normalizeWeeks('1-16'),
      note: '示例课程'
    },
    {
      kind: 'exam',
      title: '数据结构期末考试',
      locationText: '群贤二 404',
      date: addDays(today, 2),
      startTime: '09:00',
      endTime: '11:00',
      note: '示例考试，提前一天提醒'
    },
    {
      kind: 'event',
      title: '社团例会',
      locationText: '德旺图书馆',
      date: eventDate,
      startTime: minutesToClock(eventStart),
      endTime: minutesToClock(eventStart + 60),
      repeatWeekly: false,
      color: '#6e6a86',
      note: '示例活动，用于查看地图倒计时气泡'
    }
  ].map((item) => normalizeEntry({ ...item, id: makeId(item.kind) }))
}

function minutesToClock(minutes) {
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`
}

function placeNameVariants(place) {
  const parentheticals = String(place.name || '')
    .match(/[（(]([^）)]+)[）)]/g)
    ?.map((item) => item.slice(1, -1))
    .filter(Boolean) || []
  return [place.name, ...(place.aliases || []), ...parentheticals].filter(Boolean)
}

function locationSegments(text) {
  const source = String(text || '').trim()
  if (!source) return []
  const parts = source
    .split(/[\/、;；,，|\n]+/)
    .map((part) => part.trim())
    .filter(Boolean)
  return [source, ...parts]
}

function campusHintFor(text) {
  const source = String(text || '')
  if (/翔安|西部片区|西部区|学武楼|坤銮楼|文宣楼|学信楼|启信楼|益海嘉里|主楼群/.test(source))
    return 'xiangan'
  if (/思明|群贤|南强|芙蓉|海韵|嘉庚|囊萤|集美|联兴|庄汉水楼/.test(source)) return 'siming'
  return ''
}

/**
 * 把一段地点文本匹配到校园 POI。
 *
 * - 优先取最长的完整包含匹配，因此“群贤二 404”会命中“群贤二”；
 * - 多地点（A / B / C）会逐段尝试，取第一个命中的主地点，原始文本仍完整保留；
 * - 模糊搜索只作为兜底，并且要求名称互为子串且长度 ≥2，避免把
 *   “西部片区2号楼108”误认成“学生事务大厅（一楼）”。
 */
export function matchPlace(text, places = []) {
  const source = String(text || '').trim()
  if (!source || !Array.isArray(places) || !places.length) return null
  const hintedCampus = campusHintFor(source)
  const queries = locationSegments(source)
    .map((segment) => normalizePlaceQuery(segment))
    .filter(Boolean)
  if (!queries.length) return null

  let best = null
  let bestScore = 0
  for (const query of queries) {
    for (const place of places) {
      if (hintedCampus && place.campus !== hintedCampus) continue
      for (const rawName of placeNameVariants(place)) {
        const name = normalizePlaceQuery(rawName)
        if (!name || name.length < 2) continue
        let score = 0
        if (query === name) score = 1000 + name.length
        else if (query.startsWith(name)) score = 500 + name.length
        else if (query.includes(name)) score = 300 + name.length
        if (score > bestScore) {
          bestScore = score
          best = place
        }
      }
    }
  }

  if (!best) {
    const pool = hintedCampus ? places.filter((place) => place.campus === hintedCampus) : places
    for (const segment of locationSegments(source)) {
      const [candidate] = searchPlaces(pool, segment)
      if (!candidate) continue
      const acceptable = placeNameVariants(candidate).some((rawName) => {
        const name = normalizePlaceQuery(rawName)
        if (!name || name.length < 2) return false
        const query = normalizePlaceQuery(segment)
        return Boolean(query) && (query.includes(name) || name.includes(query))
      })
      if (acceptable) {
        best = candidate
        break
      }
    }
  }

  if (!best) return null
  return {
    placeId: best.id,
    placeName: best.name,
    campus: best.campus,
    x: best.x,
    y: best.y,
    lat: best.lat,
    lng: best.lng
  }
}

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

/** 从当前时刻向后查找最近一项尚未结束的日程。 */
export function findNextOccurrence(entries, settings, now = new Date(), days = 14, shifts = []) {
  const today = dateKey(now)
  const nowMs = now.getTime()
  for (let offset = 0; offset < days; offset += 1) {
    const key = addDays(today, offset)
    const upcoming = occurrencesOn(key, entries, settings, shifts).filter(
      (occurrence) => occurrenceWindow(occurrence).end > nowMs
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
  const minutes = settings?.reminderMinutes || {}
  const custom = Number(item.reminderMinutes)
  const hasCustom =
    item.reminderMinutes !== null &&
    item.reminderMinutes !== undefined &&
    Number.isFinite(custom)
  const threshold = hasCustom && custom >= 0
    ? custom
    : item.kind === 'exam'
      ? Math.max(1440, Number(minutes.exam) || 0)
      : Number(minutes[item.kind]) || 0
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

/** 把一组原始条目补齐地点匹配信息后写入本地。 */
export function attachPlaces(entries, places = []) {
  return entries.map((entry) => {
    const match = matchPlace(entry.locationText, places)
    return normalizeEntry({
      ...entry,
      placeId: match?.placeId ?? null,
      placeName: match?.placeName ?? '',
      campus: match?.campus ?? ''
    })
  })
}

export function weekdayLabel(weekday) {
  return WEEKDAY_LABELS[weekday - 1] || ''
}
