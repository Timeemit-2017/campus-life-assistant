import { isValidDateKey } from './xmuSchedule.js'
import { tableParser } from './scheduleTable.js'

const EXAM_FIELD_ALIASES = {
  title: ['课程名称', '课程名', '课程', '科目', '考试科目', 'name', 'course'],
  date: ['考试日期', '日期', '考试时间', 'date', 'examdate'],
  start: ['开始时间', '开始', '起', 'start', 'starttime'],
  end: ['结束时间', '结束', '止', 'end', 'endtime'],
  time: ['时间', '考试时段', '时段', 'time', 'session'],
  location: ['考试地点', '地点', '教室', 'location', 'room'],
  note: ['备注', '座位', '座位号', 'note']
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

function twoHourExam(startTime) {
  const end = toMinutes(startTime) + 120
  const endTime = pad2(Math.floor(end / 60) % 24) + ':' + pad2(end % 60)
  return { startTime, endTime }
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
    if (single) return twoHourExam(single)
  }
  if (startText) return twoHourExam(startText)
  const session = sessionTimes([fields.start, fields.time, fields.date].filter(Boolean).join(' '))
  if (session) return { startTime: session[0], endTime: session[1] }
  return null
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

export function parseExamJson(text) {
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

export const parseExamRows = tableParser({
  aliases: EXAM_FIELD_ALIASES,
  classify: classifyExamCells,
  buildEntries: buildExamEntries,
  countKey: 'exams',
  emptyMessage: '没有可解析的考试行'
})
