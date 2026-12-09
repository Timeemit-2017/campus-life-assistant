/**
 * 厦门大学作息时间与学期周次计算。
 *
 * 节次时间来源：厦门大学教务处《作息时间》（2022-08-09 发布）
 * https://jwc.xmu.edu.cn/info/2351/58041.htm
 *
 * 教务处公示为第 1-11 节。若校方后续调整，可在日程页「节次校正」中
 * 修改并保存到本地；默认值与来源保持同步，避免把未经核实的作息写死。
 */

export const XMU_PERIOD_SOURCE = Object.freeze({
  title: '厦门大学教务处 · 作息时间',
  url: 'https://jwc.xmu.edu.cn/info/2351/58041.htm',
  publishedAt: '2022-08-09'
})

/**
 * 厦大官方校历中的教学周起始日（第一周周一）。
 * 来源：https://dblab.xmu.edu.cn/topic/share/school-calendar/
 * 与 https://dblab.xmu.edu.cn/post/xmucalendar2026to2027/
 */
export const XMU_TERM_SOURCE = Object.freeze({
  title: '厦门大学校历',
  url: 'https://dblab.xmu.edu.cn/topic/share/school-calendar/'
})

export const XMU_TERM_CALENDAR = Object.freeze({
  20251: { start: '2025-09-01', end: '2026-01-10' },
  20252: { start: '2026-03-02', end: '2026-06-27' },
  20253: { start: '2026-06-29', end: '2026-07-18' },
  20261: { start: '2026-09-07', end: '2027-01-09' },
  20262: { start: '2027-02-15', end: '2027-06-12' },
  20263: { start: '2027-06-14', end: '2027-07-03' }
})

export function detectTerm(now = new Date()) {
  const key = dateKey(now)
  const active = Object.entries(XMU_TERM_CALENDAR).find(
    ([, term]) => key >= term.start && key <= term.end
  )
  if (active) {
    return { code: active[0], start: active[1].start, end: active[1].end, source: '校历' }
  }
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const code =
    month >= 8
      ? `${year}1`
      : month === 1
        ? `${year - 1}1`
        : month <= 6
          ? `${year}2`
          : `${year}3`
  const term = XMU_TERM_CALENDAR[code]
  if (term) return { code, start: term.start, end: term.end, source: '校历' }
  return { code, start: startOfWeek(key), end: '', source: '当前周' }
}

export const XMU_PERIODS = Object.freeze([
  { index: 1, start: '08:00', end: '08:45' },
  { index: 2, start: '08:55', end: '09:40' },
  { index: 3, start: '10:10', end: '10:55' },
  { index: 4, start: '11:05', end: '11:50' },
  { index: 5, start: '14:30', end: '15:15' },
  { index: 6, start: '15:25', end: '16:10' },
  { index: 7, start: '16:40', end: '17:25' },
  { index: 8, start: '17:35', end: '18:20' },
  { index: 9, start: '19:10', end: '19:55' },
  { index: 10, start: '20:05', end: '20:50' },
  { index: 11, start: '21:00', end: '21:45' }
])

export const WEEKDAY_LABELS = Object.freeze([
  '周一',
  '周二',
  '周三',
  '周四',
  '周五',
  '周六',
  '周日'
])

export const WEEKDAY_SHORT = Object.freeze(['一', '二', '三', '四', '五', '六', '日'])

export const DEFAULT_REMINDER_MINUTES = Object.freeze({ class: 30, exam: 30, event: 15 })
export const DEFAULT_QUIET_HOURS = Object.freeze({ enabled: false, start: '23:00', end: '07:00' })

export function pad2(value) {
  return String(value).padStart(2, '0')
}

export function timeToMinutes(text) {
  const matched = /^(\d{1,2}):(\d{2})$/.exec(String(text || '').trim())
  if (!matched) return null
  const hours = Number(matched[1])
  const minutes = Number(matched[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

export function minutesToTime(value) {
  const minutes = Number(value)
  if (!Number.isFinite(minutes)) return ''
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440
  return `${pad2(Math.floor(normalized / 60))}:${pad2(normalized % 60)}`
}

export function isValidTime(text) {
  return timeToMinutes(text) !== null
}

/** 本地日期键（YYYY-MM-DD），不经过 UTC，避免时区偏移。 */
export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function parseDateKey(key) {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''))
  if (!matched) return null
  const year = Number(matched[1])
  const month = Number(matched[2])
  const day = Number(matched[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
    return null
  return date
}

export function isValidDateKey(key) {
  const date = parseDateKey(key)
  return Boolean(date) && dateKey(date) === key
}

export function addDays(key, amount) {
  const date = parseDateKey(key)
  if (!date) return ''
  date.setDate(date.getDate() + amount)
  return dateKey(date)
}

/** ISO 星期：1 = 周一 … 7 = 周日。 */
export function isoWeekday(key) {
  const date = parseDateKey(key)
  if (!date) return 0
  return date.getDay() === 0 ? 7 : date.getDay()
}

export function startOfWeek(key) {
  return addDays(key, 1 - isoWeekday(key))
}

export function diffDays(fromKey, toKey) {
  const from = parseDateKey(fromKey)
  const to = parseDateKey(toKey)
  if (!from || !to) return 0
  return Math.round((to.getTime() - from.getTime()) / 86400000)
}

/**
 * 相对开学第一周周一计算的周次。未设置开学日期时按当前周计为第 1 周，
 * 因此页面必须同时展示“可校准”提示，不能把它当作真实校历周次。
 */
export function weekNumberFor(key, termStart) {
  if (!isValidDateKey(key) || !isValidDateKey(termStart)) return 1
  return Math.floor(diffDays(startOfWeek(termStart), startOfWeek(key)) / 7) + 1
}

export function datesOfWeek(weekStartKey) {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStartKey, index))
}

export function formatMonthDay(key) {
  const date = parseDateKey(key)
  if (!date) return ''
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export function formatDateWithWeekday(key) {
  const weekday = isoWeekday(key)
  return `${formatMonthDay(key)} ${WEEKDAY_LABELS[weekday - 1] || ''}`.trim()
}

export function formatWeekRange(weekStartKey) {
  return `${formatMonthDay(weekStartKey)} - ${formatMonthDay(addDays(weekStartKey, 6))}`
}

export function monthKeyOf(key) {
  return String(key || '').slice(0, 7)
}

export function shiftMonth(monthKey, amount) {
  const matched = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''))
  if (!matched) return monthKeyOf(dateKey(new Date()))
  const date = new Date(Number(matched[1]), Number(matched[2]) - 1 + Number(amount), 1)
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
}

export function monthLabel(monthKey) {
  const matched = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''))
  if (!matched) return ''
  return `${matched[1]}年${Number(matched[2])}月`
}

/** 返回覆盖该月的 6×7 日期矩阵，从周一开始，用于月历视图。 */
export function monthMatrixDates(monthKey) {
  const matched = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''))
  if (!matched) return []
  const first = `${matched[1]}-${matched[2]}-01`
  const start = startOfWeek(first)
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

export function createDefaultSettings(now = new Date()) {
  const detected = detectTerm(now)
  const manual = startOfWeek(dateKey(now))
  return {
    termStartMode: 'auto',
    manualTermStart: manual,
    termStart: detected.start,
    termCode: detected.code,
    autoTermStart: detected.start,
    autoTermCode: detected.code,
    autoTermSource: detected.source,
    periods: XMU_PERIODS.map((period) => ({ ...period })),
    reminderMinutes: { ...DEFAULT_REMINDER_MINUTES },
    quietHours: { ...DEFAULT_QUIET_HOURS }
  }
}

function sanitizePeriod(raw, fallbackIndex) {
  if (!raw || typeof raw !== 'object') return null
  const index = Number(raw.index)
  if (!Number.isInteger(index) || index < 1 || index > 20) return null
  const start = String(raw.start || '')
  const end = String(raw.end || '')
  if (!isValidTime(start) || !isValidTime(end)) return null
  if (timeToMinutes(end) <= timeToMinutes(start)) return null
  return { index: index || fallbackIndex, start, end }
}

export function normalizePeriods(raw) {
  if (!Array.isArray(raw)) return XMU_PERIODS.map((period) => ({ ...period }))
  const seen = new Set()
  const periods = raw
    .map((item, index) => sanitizePeriod(item, index + 1))
    .filter((item) => {
      if (!item || seen.has(item.index)) return false
      seen.add(item.index)
      return true
    })
    .sort((a, b) => a.index - b.index)
  return periods.length ? periods : XMU_PERIODS.map((period) => ({ ...period }))
}

function sanitizeMinutes(value, fallback, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.round(number)))
}

export function normalizeSettings(raw, now = new Date()) {
  const base = createDefaultSettings(now)
  if (!raw || typeof raw !== 'object') return base
  const periods = normalizePeriods(raw.periods)
  const reminder = raw.reminderMinutes || {}
  const quiet = raw.quietHours || {}
  const mode = raw.termStartMode
    ? (raw.termStartMode === 'manual' ? 'manual' : 'auto')
    : (isValidDateKey(raw.termStart) ? 'manual' : 'auto')
  const manualTermStart = isValidDateKey(raw.manualTermStart)
    ? raw.manualTermStart
    : isValidDateKey(raw.termStart)
      ? raw.termStart
      : base.manualTermStart
  const detected = detectTerm(now)
  const cached = isValidDateKey(raw.autoTermStart) ? raw.autoTermStart : ''
  const cachedCode = typeof raw.autoTermCode === 'string' ? raw.autoTermCode : ''
  const useCached = cached && (cachedCode === detected.code || detected.source !== '校历')
  const autoTermStart = useCached ? cached : detected.start
  const termCode = mode === 'manual'
    ? (typeof raw.termCode === 'string' && raw.termCode ? raw.termCode : detected.code)
    : useCached && cachedCode
      ? cachedCode
      : detected.code
  return {
    termStartMode: mode,
    manualTermStart,
    termStart: mode === 'manual' ? manualTermStart : autoTermStart,
    termCode,
    autoTermStart,
    autoTermCode: termCode,
    autoTermSource: useCached ? raw.autoTermSource || 'ICS' : detected.source,
    periods,
    reminderMinutes: {
      class: sanitizeMinutes(reminder.class, DEFAULT_REMINDER_MINUTES.class, 0, 240),
      exam: sanitizeMinutes(reminder.exam, DEFAULT_REMINDER_MINUTES.exam, 0, 240),
      event: sanitizeMinutes(reminder.event, DEFAULT_REMINDER_MINUTES.event, 0, 240)
    },
    quietHours: {
      enabled: Boolean(quiet.enabled),
      start: isValidTime(quiet.start) ? quiet.start : DEFAULT_QUIET_HOURS.start,
      end: isValidTime(quiet.end) ? quiet.end : DEFAULT_QUIET_HOURS.end
    }
  }
}

export function periodAt(index, settings) {
  const periods = settings?.periods?.length ? settings.periods : XMU_PERIODS
  return periods.find((period) => period.index === Number(index)) || null
}

export function periodAtOrDefault(index, settings) {
  return periodAt(index, settings) || XMU_PERIODS.find((period) => period.index === Number(index))
}

export function periodRangeLabel(startPeriod, endPeriod) {
  const start = Number(startPeriod)
  const end = Number(endPeriod)
  if (!Number.isInteger(start)) return ''
  if (!Number.isInteger(end) || end === start) return `第${start}节`
  return `第${start}-${end}节`
}

/** 计算节次对应的时间窗，返回分钟数，便于状态判断。 */
export function periodWindow(startPeriod, endPeriod, settings) {
  const start = periodAtOrDefault(startPeriod, settings)
  const end = periodAtOrDefault(endPeriod, settings) || start
  if (!start || !end) return null
  const startMinutes = timeToMinutes(start.start)
  const endMinutes = timeToMinutes(end.end)
  if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return null
  return {
    startTime: start.start,
    endTime: end.end,
    startMinutes,
    endMinutes
  }
}

export function isQuietTime(nowMinutes, quietHours) {
  if (!quietHours?.enabled) return false
  const start = timeToMinutes(quietHours.start)
  const end = timeToMinutes(quietHours.end)
  if (start === null || end === null || start === end) return false
  const minutes = ((Number(nowMinutes) % 1440) + 1440) % 1440
  // 跨天静默（如 23:00-07:00）需要分成两段判断。
  return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end
}

export function formatCountdown(minutes) {
  const value = Math.max(0, Math.round(Number(minutes) || 0))
  if (value >= 1440) {
    const days = Math.round(value / 1440)
    return `约 ${days} 天后`
  }
  if (value >= 120) return `约 ${Math.round(value / 60)} 小时后`
  if (value >= 60) return '约 1 小时后'
  return `${value} 分钟后`
}
