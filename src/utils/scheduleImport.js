/**
 * 教务课表导入解析。
 *
 * 支持五类输入：
 * - 教务系统复制出来的表格文本（制表符/多空格分隔）
 * - CSV / TSV 文件
 * - 从网页另存或复制的 HTML 表格
 * - JSON 数组（便于调试与其他工具导出）
 * - iCalendar (.ics)，含用户脚本导出的厦大课表扩展字段
 *
 * 设计取舍：不保存教务账号密码，也不做客户端直连教务系统；
 * 需要账号同步时走 uniCloud 服务端并遵守校方规定（需求 FR-C-01 方式 C）。
 */
import { isValidDateKey } from './xmuSchedule.js'
import { normalizeWeeks } from './schedule.js'
import { parseIcsImport } from './ics.js'

export const IMPORT_INSTRUCTIONS = Object.freeze([
  '打开厦门大学教务系统课表页面（jw.xmu.edu.cn），选择当前学期。',
  '直接复制整张课程表粘贴到下方，或把课表另存为 CSV / HTML 后选择文件。',
  '零密码推荐：在课表页运行 docs/userscript/xmu-jw-ics.user.js 导出 .ics，再在这里选择文件。',
  '表格需包含：课程名称、星期、节次、周次、地点；教师可选。',
  '本工具不会保存教务账号或密码；账号直连同步属于后续云端能力。'
])

export const IMPORT_SAMPLE = `课程名称,教师,周次,星期,节次,地点
高等数学 A,陈老师,1-16周,周一,1-2节,群贤二 404
大学英语,林老师,1-16周,周三,3-4节,庄汉水楼（南强二）301
数据结构,王老师,1-16周,周五,5-6节,海韵教学楼 201`

export const IMPORT_EXAM_INSTRUCTIONS = Object.freeze([
  '从教务系统考试安排页复制考试列表，或整理成 CSV / ICS / JSON 后导入。',
  '零密码推荐：在教务页运行 docs/userscript/xmu-jw-ics.user.js，点「导出考试 ICS」再选择文件。',
  '表头建议：课程名称、考试日期、开始时间、结束时间、考试地点；备注可选。',
  '日期支持 2026-01-05 / 2026/1/5 / 20260105；时间支持 09:00-11:00 或分列填写。',
  '只有「上午/下午/晚上」时，会按 09:00-11:00 / 14:30-16:30 / 19:10-21:10 兜底。',
  '考试导入后仍可在地图上定位、设置提前一天提醒。'
])

export const IMPORT_EXAM_SAMPLE = `课程名称,考试日期,开始时间,结束时间,考试地点,备注
数据结构,2026-01-05,09:00,11:00,群贤二 404,闭卷
大学英语,2026-01-08,14:30,16:30,庄汉水楼（南强二）301,
大学物理B（下）,2026-01-12,上午,,西部片区2号楼108,`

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

const BUILT_HEADER_INDEX = new Map()
for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
  for (const alias of aliases) BUILT_HEADER_INDEX.set(normalizeHeader(alias), field)
}

function normalizeHeader(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\u00a0:：()（）/\\-]/g, '')
}

function normalizeKey(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, '')
}

const EXAM_FIELD_ALIASES = {
  title: ['课程名称', '课程名', '课程', '科目', '考试科目', 'name', 'course'],
  date: ['考试日期', '日期', '考试时间', 'date', 'examdate'],
  start: ['开始时间', '开始', '起', 'start', 'starttime'],
  end: ['结束时间', '结束', '止', 'end', 'endtime'],
  time: ['时间', '考试时段', '时段', 'time', 'session'],
  location: ['考试地点', '地点', '教室', 'location', 'room'],
  note: ['备注', '座位', '座位号', 'note']
}

const EXAM_HEADER_INDEX = new Map()
for (const [field, aliases] of Object.entries(EXAM_FIELD_ALIASES)) {
  for (const alias of aliases) EXAM_HEADER_INDEX.set(normalizeHeader(alias), field)
}

function pad2(value) {
  return String(value).padStart(2, '0')
}

export function normalizeExamDate(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  let year
  let month
  let day
  const full = /^(\d{4})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})/.exec(raw)
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(raw)
  if (full) {
    year = Number(full[1])
    month = Number(full[2])
    day = Number(full[3])
  } else if (compact) {
    year = Number(compact[1])
    month = Number(compact[2])
    day = Number(compact[3])
  } else {
    return ''
  }
  const key = `${year}-${pad2(month)}-${pad2(day)}`
  return isValidDateKey(key) ? key : ''
}

function normalizeClock(value) {
  const raw = String(value || '').trim()
  const matched = /^(\d{1,2})\s*[:：]\s*(\d{2})$/.exec(raw)
  if (!matched) return ''
  const hours = Number(matched[1])
  const minutes = Number(matched[2])
  if (hours > 23 || minutes > 59) return ''
  return `${pad2(hours)}:${pad2(minutes)}`
}

function toMinutes(clock) {
  const matched = /^(\d{1,2}):(\d{2})$/.exec(String(clock || ''))
  return matched ? Number(matched[1]) * 60 + Number(matched[2]) : null
}

function sessionTimes(text) {
  const source = String(text || '')
  if (/上午|早上|上午场/.test(source)) return ['09:00', '11:00']
  if (/下午|午后/.test(source)) return ['14:30', '16:30']
  if (/晚上|晚间|夜场/.test(source)) return ['19:10', '21:10']
  return null
}

export function parseExamTimes(fields) {
  const startText = normalizeClock(fields.start)
  const endText = normalizeClock(fields.end)
  if (startText && endText) {
    return toMinutes(endText) > toMinutes(startText) ? { startTime: startText, endTime: endText } : null
  }
  const timeText = String(fields.time || '').trim()
  if (timeText) {
    const range = timeText.split(/\s*[-~至到]\s*/)
    if (range.length >= 2) {
      const start = normalizeClock(range[0])
      const end = normalizeClock(range[1])
      if (start && end && toMinutes(end) > toMinutes(start)) return { startTime: start, endTime: end }
    }
    const session = sessionTimes(timeText)
    if (session) return { startTime: session[0], endTime: session[1] }
    const single = normalizeClock(timeText)
    if (single) return { startTime: single, endTime: `${pad2(Math.floor((toMinutes(single) + 120) / 60) % 24)}:${pad2((toMinutes(single) + 120) % 60)}` }
  }
  if (startText) {
    const endMinutes = toMinutes(startText) + 120
    return { startTime: startText, endTime: `${pad2(Math.floor(endMinutes / 60) % 24)}:${pad2(endMinutes % 60)}` }
  }
  const session = sessionTimes([fields.start, fields.time, fields.date].filter(Boolean).join(' '))
  if (session) return { startTime: session[0], endTime: session[1] }
  return null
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

function splitDelimitedLine(line, delimiter) {
  const cells = []
  let current = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        current += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        current += char
      }
      continue
    }
    if (char === '"') {
      quoted = true
      continue
    }
    if (char === delimiter) {
      cells.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  cells.push(current.trim())
  return cells
}

function detectDelimiter(lines) {
  const candidates = ['\t', ',', '，', '|', ';', '；']
  let best = '\t'
  let bestCount = 0
  for (const candidate of candidates) {
    const count = lines.reduce((total, line) => total + line.split(candidate).length - 1, 0)
    if (count > bestCount) {
      bestCount = count
      best = candidate
    }
  }
  return bestCount > 0 ? best : null
}

function decodeEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
}

function stripTags(text) {
  return decodeEntities(String(text || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

function parseHtmlRows(text) {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(text, 'text/html')
    return [...doc.querySelectorAll('table tr')].map((row) =>
      [...row.querySelectorAll('th,td')].map((cell) => cell.textContent.trim())
    )
  }
  return [...text.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
    [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) => stripTags(cell[1]))
  )
}

function mapHeaders(cells) {
  const mapping = {}
  cells.forEach((cell, index) => {
    const field = BUILT_HEADER_INDEX.get(normalizeHeader(cell))
    if (field && mapping[field] === undefined) mapping[field] = index
  })
  return Object.keys(mapping).length >= 2 ? mapping : null
}

function looksLikeHeader(cells) {
  return Boolean(mapHeaders(cells))
}

function pick(mapping, cells, field) {
  if (!mapping || mapping[field] === undefined) return ''
  return cells[mapping[field]] || ''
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

function extractFields(cells, mapping) {
  if (mapping) {
    return {
      title: pick(mapping, cells, 'title'),
      teacher: pick(mapping, cells, 'teacher'),
      weeks: pick(mapping, cells, 'weeks'),
      weekday: pick(mapping, cells, 'weekday'),
      periods: pick(mapping, cells, 'periods'),
      location: pick(mapping, cells, 'location')
    }
  }
  return classifyCells(cells)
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

function extractRows(source) {
  if (/<table[\s>]/i.test(source) || /<tr[\s>]/i.test(source)) {
    return parseHtmlRows(source).filter((row) => row.some((cell) => String(cell).trim()))
  }
  const lines = source.split(/\r?\n/).filter((line) => line.trim())
  const delimiter = detectDelimiter(lines)
  return lines.map((line) =>
    delimiter
      ? splitDelimitedLine(line, delimiter)
      : line
          .trim()
          .split(/\t|\s{2,}/)
          .map((cell) => cell.trim())
          .filter(Boolean)
  )
}

function mapExamHeaders(cells) {
  const mapping = {}
  cells.forEach((cell, index) => {
    const field = EXAM_HEADER_INDEX.get(normalizeHeader(cell))
    if (field && mapping[field] === undefined) mapping[field] = index
  })
  return Object.keys(mapping).length >= 2 ? mapping : null
}

function pickExam(mapping, cells, field) {
  if (!mapping || mapping[field] === undefined) return ''
  return cells[mapping[field]] || ''
}

function classifyExamCells(cells) {
  const values = cells.map((cell) => String(cell || '').trim()).filter(Boolean)
  const result = { title: '', date: '', start: '', end: '', time: '', location: '', note: '' }
  const rest = []
  for (const cell of values) {
    const date = normalizeExamDate(cell)
    if (date && !result.date) {
      result.date = cell
      const range = /(\d{1,2}:\d{2})\s*[-~至到]\s*(\d{1,2}:\d{2})/.exec(cell)
      if (range && !result.time) result.time = `${range[1]}-${range[2]}`
      continue
    }
    if (!result.time && /(\d{1,2}:\d{2})\s*[-~至到]\s*(\d{1,2}:\d{2})/.test(cell)) {
      result.time = cell
      continue
    }
    if (!result.time && /上午|下午|晚上/.test(cell)) {
      result.time = cell
      continue
    }
    if (!result.location && /(楼|室|馆|厅|场|校区|教室)/.test(cell)) {
      result.location = cell
      continue
    }
    rest.push(cell)
  }
  if (rest.length) result.title = rest.shift()
  if (rest.length) result.note = rest.join(' ')
  return result
}

function extractExamFields(cells, mapping) {
  if (mapping) {
    return {
      title: pickExam(mapping, cells, 'title'),
      date: pickExam(mapping, cells, 'date'),
      start: pickExam(mapping, cells, 'start'),
      end: pickExam(mapping, cells, 'end'),
      time: pickExam(mapping, cells, 'time'),
      location: pickExam(mapping, cells, 'location'),
      note: pickExam(mapping, cells, 'note')
    }
  }
  return classifyExamCells(cells)
}

function buildExamEntries(fields, lineNumber, errors) {
  const title = String(fields.title || '').trim()
  const date = normalizeExamDate(fields.date)
  const locationText = String(fields.location || '').trim()
  if (!title) {
    errors.push({ line: lineNumber, message: '缺少考试课程名称' })
    return []
  }
  if (!date) {
    errors.push({ line: lineNumber, message: `无法识别考试日期：${fields.date || '空'}` })
    return []
  }
  const times = parseExamTimes(fields)
  if (!times) {
    errors.push({ line: lineNumber, message: `无法识别考试时间：${fields.time || fields.start || '空'}` })
    return []
  }
  return [
    {
      kind: 'exam',
      title,
      date,
      startTime: times.startTime,
      endTime: times.endTime,
      locationText,
      note: String(fields.note || '从考试安排导入').trim() || '从考试安排导入'
    }
  ]
}

function parseExamJson(text) {
  const data = JSON.parse(text)
  const list = Array.isArray(data) ? data : Array.isArray(data?.exams) ? data.exams : null
  if (!list) throw new Error('JSON 需要是数组或包含 exams 数组')
  const errors = []
  const entries = []
  list.forEach((item, index) => {
    const built = buildExamEntries(
      {
        title: item.title ?? item.name ?? item['课程名称'] ?? item['科目'] ?? '',
        date: item.date ?? item['考试日期'] ?? item['日期'] ?? '',
        start: item.startTime ?? item['开始时间'] ?? '',
        end: item.endTime ?? item['结束时间'] ?? '',
        time: item.time ?? item['时间'] ?? '',
        location: item.location ?? item.room ?? item['考试地点'] ?? item['地点'] ?? '',
        note: item.note ?? item['备注'] ?? ''
      },
      index + 1,
      errors
    )
    entries.push(...built)
  })
  return { entries, errors }
}

function parseExamRows(source) {
  const rows = extractRows(source)
  if (!rows.length) {
    return { entries: [], errors: [{ line: 0, message: '没有可解析的考试行' }], stats: { rows: 0, exams: 0 } }
  }
  let mapping = null
  const entries = []
  const errors = []
  rows.forEach((row, index) => {
    const lineNumber = index + 1
    if (!row.some((cell) => String(cell).trim())) return
    const examMapping = mapExamHeaders(row)
    if (examMapping) {
      mapping = examMapping
      return
    }
    const fields = extractExamFields(row, mapping)
    entries.push(...buildExamEntries(fields, lineNumber, errors))
  })
  return { entries, errors, stats: { rows: rows.length, exams: entries.length } }
}

function parseJson(text) {
  const data = JSON.parse(text)
  const list = Array.isArray(data) ? data : Array.isArray(data?.courses) ? data.courses : null
  if (!list) throw new Error('JSON 需要是数组或包含 courses 数组')
  return list.map((item) => {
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
  }).flat()
}

/**
 * 主入口：把任意支持的文本解析成课程条目（CSV / TSV / HTML / JSON / ICS）。
 * @returns {{ entries: object[], errors: {line:number,message:string}[], stats: object }}
 */
export function parseScheduleImport(text, options = {}) {
  const source = String(text || '').replace(/^\uFEFF/, '').trim()
  const mode = options.mode === 'exam' ? 'exam' : 'class'
  if (!source)
    return { entries: [], errors: [{ line: 0, message: '内容为空' }], stats: { rows: 0, courses: 0 } }

  if (/BEGIN:VCALENDAR/i.test(source))
    return parseIcsImport(source, options.settings, mode)

  if (source.startsWith('[') || source.startsWith('{')) {
    try {
      if (mode === 'exam') {
        const result = parseExamJson(source)
        return {
          ...result,
          stats: { rows: result.entries.length, exams: result.entries.length }
        }
      }
      const entries = parseJson(source)
      return {
        entries,
        errors: entries.length ? [] : [{ line: 0, message: 'JSON 中没有课程' }],
        stats: { rows: entries.length, courses: entries.length }
      }
    } catch (error) {
      return {
        entries: [],
        errors: [{ line: 0, message: `JSON 解析失败：${error.message}` }],
        stats: { rows: 0, courses: 0 }
      }
    }
  }

  if (mode === 'exam') return parseExamRows(source)

  const rows = extractRows(source)
  if (!rows.length)
    return { entries: [], errors: [{ line: 0, message: '没有可解析的表格行' }], stats: { rows: 0, courses: 0 } }

  let mapping = null
  const entries = []
  const errors = []
  rows.forEach((row, index) => {
    const lineNumber = index + 1
    if (!row.some((cell) => String(cell).trim())) return
    const headerMapping = mapHeaders(row)
    if (headerMapping) {
      mapping = headerMapping
      return
    }
    if (looksLikeHeader(row)) return
    const fields = extractFields(row, mapping)
    entries.push(...buildEntries(fields, lineNumber, errors))
  })

  return {
    entries,
    errors,
    stats: { rows: rows.length, courses: entries.length }
  }
}

export function entryImportKey(entry) {
  return [
    normalizeKey(entry.title),
    entry.weekday,
    entry.startPeriod,
    entry.endPeriod,
    (entry.weeks || []).join(','),
    normalizeKey(entry.locationText)
  ].join('|')
}

/**
 * 合并导入结果：
 * - merge：保留现有条目，只追加不重复的课程；
 * - replace：保留考试与活动，替换全部课程。
 */
export function mergeClassEntries(existing, imported, mode = 'merge') {
  const base =
    mode === 'replace' ? existing.filter((entry) => entry.kind !== 'class') : [...existing]
  const seen = new Set(base.map(entryImportKey))
  const added = []
  let duplicates = 0
  for (const entry of imported) {
    if (entry.kind !== 'class') continue
    const key = entryImportKey(entry)
    if (seen.has(key)) {
      duplicates += 1
      continue
    }
    seen.add(key)
    added.push(entry)
  }
  return {
    entries: [...base, ...added],
    added: added.length,
    duplicates
  }
}

/** 混合条目去重键：课程按课表维度，活动/考试按日期+时间+地点。 */
export function entryScheduleKey(entry) {
  if (entry.kind === 'class') return `class|${entryImportKey(entry)}`
  return [
    'other',
    entry.kind,
    normalizeKey(entry.title),
    entry.date,
    entry.startTime,
    entry.endTime,
    entry.allDay ? '1' : '0',
    normalizeKey(entry.locationText)
  ].join('|')
}

/**
 * ICS 等混合来源的合并：
 * - 课程沿用 mergeClassEntries 的追加/替换语义；
 * - 活动与考试始终追加去重，替换模式也不会删掉已有活动。
 */
export function mergeImportedEntries(existing, imported, mode = 'merge', replaceKind = 'class') {
  const base = mode === 'replace' ? existing.filter((entry) => entry.kind !== replaceKind) : [...existing]
  const entries = [...base]
  const seen = new Set(entries.map(entryScheduleKey))
  let added = 0
  let duplicates = 0
  for (const entry of imported) {
    const key = entryScheduleKey(entry)
    if (seen.has(key)) {
      duplicates += 1
      continue
    }
    seen.add(key)
    entries.push(entry)
    added += 1
  }
  return { entries, added, duplicates }
}
