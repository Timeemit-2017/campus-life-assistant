import { normalizeWeeks } from './schedule.js'
import { tableParser } from './scheduleTable.js'

const WEEKDAY_CN = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  日: 7,
  天: 7,
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 6,
  7: 7
}
const WEEKDAY_EN = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 }

const FIELD_ALIASES = {
  title: ['课程名称', '课程名', '课程', '科目', '教学班', 'name', 'course', 'coursename'],
  teacher: ['教师', '任课教师', '授课教师', '老师', 'teacher'],
  weeks: ['周次', '上课周次', '起止周', '周数', '周', 'week', 'weeks'],
  weekday: ['星期', '周几', '上课星期', '星期几', 'weekday', 'day'],
  periods: ['节次', '上课节次', '节', 'period', 'periods', '时间'],
  location: ['地点', '上课地点', '教学地点', '教室', 'location', 'room', 'classroom']
}

export function parseWeekday(value) {
  const text = String(value || '').trim()
  if (!text) return null
  if (/^[1-7]$/.test(text)) return Number(text)
  const matched = /(?:星期|周|礼拜)\s*([一二三四五六日天1-7])/.exec(text)
  if (matched) return WEEKDAY_CN[matched[1]] || null
  const english = WEEKDAY_EN[text.slice(0, 3).toLowerCase()]
  return english || null
}

function parsePeriodToken(token) {
  const matched = /(\d{1,2})\s*(?:[-~至到]\s*(\d{1,2}))?/.exec(String(token || ''))
  if (!matched) return null
  let start = Number(matched[1])
  let end = matched[2] ? Number(matched[2]) : start
  if (start > end) [start, end] = [end, start]
  if (start < 1 || end > 20) return null
  return { startPeriod: start, endPeriod: end }
}

/** 解析 "1-2节" / "第3,4节" / "5-6节,7-8节"，返回多个连续区间。 */
export function parsePeriods(value) {
  const text = String(value || '')
    .replace(/[（）()]/g, ' ')
    .replace(/[第节]/g, ' ')
  const tokens = text.split(/[,，、;；/|]+|\s+/).filter(Boolean)
  const ranges = []
  for (const token of tokens) {
    const range = parsePeriodToken(token)
    if (!range) continue
    const duplicate = ranges.some(
      (item) => item.startPeriod === range.startPeriod && item.endPeriod === range.endPeriod
    )
    if (!duplicate) ranges.push(range)
  }
  return ranges.sort((a, b) => a.startPeriod - b.startPeriod)
}

export function parseWeeksCell(value) {
  return normalizeWeeks(String(value || '').replace(/周/g, ''))
}

/**
 * 无表头时按内容猜测列：先找“周/节/星期”明确标记，
 * 再从剩余单元格里区分课程名、教师与地点。
 */
function classifyCells(cells) {
  const values = cells.map((cell) => String(cell || '').trim()).filter(Boolean)
  const result = { title: '', teacher: '', weeks: '', weekday: '', periods: '', location: '' }
  const rest = []
  for (const cell of values) {
    if (!result.weekday && /(星期|周[一二三四五六日天]|^[1-7]$|^(mon|tue|wed|thu|fri|sat|sun))/i.test(cell)) {
      const weekday = parseWeekday(cell)
      if (weekday) {
        result.weekday = String(weekday)
        continue
      }
    }
    if (!result.weeks && /周/.test(cell) && !/星期/.test(cell)) {
      result.weeks = cell
      continue
    }
    if (!result.periods && /节/.test(cell)) {
      result.periods = cell
      continue
    }
    rest.push(cell)
  }
  // 没有显式“周/节”标记时，按剩余单元格里的区间猜测。
  for (let index = 0; index < rest.length; index += 1) {
    const cell = rest[index]
    if (!result.weeks && !result.periods && /^\d{1,2}\s*-\s*\d{1,2}$/.test(cell)) {
      result.periods = cell
      rest.splice(index, 1)
      break
    }
  }
  for (let index = 0; index < rest.length; index += 1) {
    const cell = rest[index]
    if (/^\d{1,2}(?:\s*-\s*\d{1,2})?(?:\s*[,，]\s*\d{1,2}(?:\s*-\s*\d{1,2})?)*$/.test(cell)) {
      if (!result.weeks) result.weeks = cell
      else if (!result.periods) result.periods = cell
      rest.splice(index, 1)
      index -= 1
    }
  }
  const locationIndex = rest.findIndex((cell) =>
    /(教学楼|楼|馆|室|厅|场|园|校区|教室|中心|公寓)/.test(cell)
  )
  if (locationIndex >= 0) {
    result.location = rest[locationIndex]
    rest.splice(locationIndex, 1)
  }
  if (rest.length) result.title = rest.shift()
  if (rest.length) result.teacher = rest.find((cell) => cell.length <= 12) || ''
  if (!result.location && rest.length) {
    const remaining = rest.filter((cell) => cell !== result.teacher)
    if (remaining.length) result.location = remaining[0]
  }
  return result
}

function buildEntries(fields, lineNumber, errors) {
  const title = String(fields.title || '').trim()
  const weekday = parseWeekday(fields.weekday)
  const weeks = parseWeeksCell(fields.weeks)
  const ranges = parsePeriods(fields.periods)
  const locationText = String(fields.location || '').trim()
  const teacher = String(fields.teacher || '').trim()
  if (!title) {
    errors.push({ line: lineNumber, message: '缺少课程名称' })
    return []
  }
  if (!weekday) {
    errors.push({ line: lineNumber, message: `无法识别星期：${fields.weekday || '空'}` })
    return []
  }
  if (!ranges.length) {
    errors.push({ line: lineNumber, message: `无法识别节次：${fields.periods || '空'}` })
    return []
  }
  if (!weeks.length) {
    errors.push({ line: lineNumber, message: `无法识别周次：${fields.weeks || '空'}` })
    return []
  }
  return ranges.map((range) => ({
    kind: 'class',
    title,
    teacher,
    locationText,
    weekday,
    startPeriod: range.startPeriod,
    endPeriod: range.endPeriod,
    weeks,
    note: '从教务系统导入'
  }))
}

export function parseCourseJson(text) {
  const data = JSON.parse(text)
  const list = Array.isArray(data) ? data : Array.isArray(data?.courses) ? data.courses : null
  if (!list) throw new Error('JSON 需要是数组或包含 courses 数组')
  return list.flatMap((item) => {
    const weekday = parseWeekday(item.weekday ?? item.day ?? item['星期'])
    const weeks = parseWeeksCell(item.weeks ?? item.week ?? item['周次'])
    const periods = item.periods ?? item.period ?? item['节次']
    const ranges = Array.isArray(periods) ? periods : parsePeriods(periods)
    return ranges.map((range) => ({
      kind: 'class',
      title: String(item.title ?? item.name ?? item['课程名称'] ?? '').trim(),
      teacher: String(item.teacher ?? item['教师'] ?? '').trim(),
      locationText: String(item.location ?? item.room ?? item['地点'] ?? '').trim(),
      weekday,
      weeks,
      startPeriod: typeof range === 'object' ? range.startPeriod : range,
      endPeriod: typeof range === 'object' ? range.endPeriod : range,
      note: '从 JSON 导入'
    }))
  })
}

export const parseCourseRows = tableParser({
  aliases: FIELD_ALIASES,
  classify: classifyCells,
  buildEntries,
  countKey: 'courses',
  emptyMessage: '没有可解析的表格行'
})
