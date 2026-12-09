/**
 * iCalendar (.ics) 导入。
 *
 * 主要面向两种来源：
 * 1. docs/userscript/xmu-jw-ics.user.js 导出的厦大课表 ICS：每个 VEVENT 带
 *    X-XMU-* 扩展属性，可以无损还原课程名、教师、教室、星期、节次与周次；
 * 2. 通用日历导出的普通 VEVENT：按日期/时间导入为自定义活动，不猜测课程。
 *
 * 不依赖第三方库；时间按本地时区处理，TZID 暂不展开（厦大脚本导出的是本地
 * 浮动时间，不受 TZID 影响）。
 */
import {
  addDays,
  createDefaultSettings,
  dateKey,
  isoWeekday,
  timeToMinutes,
  weekNumberFor
} from './xmuSchedule.js'
import { normalizePeriodRange, normalizeWeeks } from './schedule.js'

const MAX_EVENT_OCCURRENCES = 300

function unfold(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0)
}

function unescapeText(value) {
  return String(value || '')
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
}

function parseContentLine(line) {
  const nameMatch = /^([A-Za-z0-9-]+)/.exec(line)
  if (!nameMatch) return null
  const name = nameMatch[1].toUpperCase()
  const params = {}
  let index = name.length
  while (line[index] === ';') {
    index += 1
    const equal = line.indexOf('=', index)
    if (equal < 0) break
    const key = line.slice(index, equal).trim().toUpperCase()
    index = equal + 1
    let value = ''
    if (line[index] === '"') {
      index += 1
      while (index < line.length && line[index] !== '"') value += line[index++]
      index += 1
    } else {
      while (index < line.length && line[index] !== ';' && line[index] !== ':')
        value += line[index++]
    }
    params[key] = value
  }
  if (line[index] === ':') index += 1
  return { name, params, value: line.slice(index) }
}

function parseIcsDate(value) {
  const raw = String(value || '').trim()
  const matched = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2}))?(Z)?$/i.exec(raw)
  if (!matched) return null
  const year = Number(matched[1])
  const month = Number(matched[2])
  const day = Number(matched[3])
  const hours = Number(matched[4] || 0)
  const minutes = Number(matched[5] || 0)
  const seconds = Number(matched[6] || 0)
  const date = matched[7]
    ? new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds))
    : new Date(year, month - 1, day, hours, minutes, seconds)
  return {
    date,
    allDay: matched[4] === undefined,
    key: dateKey(date),
    minutes: date.getHours() * 60 + date.getMinutes()
  }
}

function buildEvent(properties) {
  const read = (name) => properties[name] || ''
  const xProps = {}
  for (const [name, value] of Object.entries(properties)) {
    if (name.startsWith('X-')) xProps[name] = value
  }
  return {
    uid: unescapeText(read('UID')),
    summary: unescapeText(read('SUMMARY')),
    location: unescapeText(read('LOCATION')),
    description: unescapeText(read('DESCRIPTION')),
    start: parseIcsDate(read('DTSTART')),
    end: parseIcsDate(read('DTEND') || read('DTSTART')),
    rrule: read('RRULE'),
    x: xProps
  }
}

/** 解析出原始 VEVENT 列表，供导入与调试复用。 */
export function parseIcsEvents(text) {
  const events = []
  let current = null
  for (const line of unfold(text)) {
    if (/^BEGIN:VEVENT$/i.test(line)) {
      current = {}
      continue
    }
    if (/^END:VEVENT$/i.test(line)) {
      if (current) events.push(buildEvent(current))
      current = null
      continue
    }
    if (!current) continue
    const property = parseContentLine(line)
    if (property) current[property.name] = property.value
  }
  return events
}

function isClassEvent(event) {
  const kind = String(event.x['X-XMU-KIND'] || '').toLowerCase()
  return kind === 'class' || Boolean(event.x['X-XMU-PERIODS'] || event.x['X-XMU-WEEKS'])
}

function parseTeacher(event) {
  const fromProperty = String(event.x['X-XMU-TEACHER'] || '').trim()
  if (fromProperty) return fromProperty
  const matched = /(?:教师|老师)[:：]\s*([^\n;]+)/.exec(event.description || '')
  return matched ? matched[1].trim() : ''
}

function clockOf(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function examEntriesFromEvents(events) {
  const errors = []
  const exams = []
  const seen = new Set()
  events.forEach((event, index) => {
    const title = event.summary || event.x['X-XMU-COURSE'] || ''
    if (!title) {
      errors.push({ line: index + 1, message: '考试缺少课程名称（SUMMARY）' })
      return
    }
    if (!event.start) {
      errors.push({ line: index + 1, message: `考试「${title}」缺少日期` })
      return
    }
    let startTime = clockOf(event.start.date)
    let endTime = event.end ? clockOf(event.end.date) : ''
    let note = event.description || ''
    if (event.start.allDay || !endTime) {
      startTime = '09:00'
      endTime = '11:00'
      note = [note, 'ICS 未提供具体时间，按 09:00-11:00 导入'].filter(Boolean).join('\n')
    }
    if (endTime <= startTime) {
      errors.push({ line: index + 1, message: `考试「${title}」时间顺序无效` })
      return
    }
    const seat = String(event.x['X-XMU-SEAT'] || '').trim()
    const type = String(event.x['X-XMU-EXAM-TYPE'] || '').trim()
    if (seat) note = [note, `座位: ${seat}`].filter(Boolean).join('\n')
    if (type) note = [note, `类型: ${type}`].filter(Boolean).join('\n')
    const key = [title, event.start.key, startTime, endTime, event.location].join('|')
    if (seen.has(key)) return
    seen.add(key)
    exams.push({
      kind: 'exam',
      title,
      date: event.start.key,
      startTime,
      endTime,
      locationText: event.location || '',
      note: note || '从 ICS 导入'
    })
  })
  return { entries: exams, errors, stats: { rows: events.length, events: events.length, courses: 0, activities: 0, exams: exams.length } }
}

function classWeeks(event, settings) {
  const explicit = event.x['X-XMU-WEEKS']
  if (explicit) return normalizeWeeks(String(explicit).replace(/周/g, ''))
  if (!event.start) return []
  const startWeek = weekNumberFor(event.start.key, settings.termStart)
  const until = /UNTIL=([0-9TZ]+)/i.exec(event.rrule || '')
  const count = /COUNT=(\d+)/i.exec(event.rrule || '')
  const interval = Math.max(1, Number(/INTERVAL=(\d+)/i.exec(event.rrule || '')?.[1] || 1))
  let endWeek = startWeek
  if (count) endWeek = startWeek + (Number(count[1]) - 1) * interval
  else if (until) {
    const untilDate = parseIcsDate(until[1])
    if (untilDate) endWeek = weekNumberFor(untilDate.key, settings.termStart)
  }
  const weeks = []
  for (let week = startWeek; week <= endWeek; week += interval) {
    if (week >= 1 && week <= 60) weeks.push(week)
  }
  return weeks
}

function classPeriods(event, settings) {
  const explicit = event.x['X-XMU-PERIODS']
  if (explicit) return normalizePeriodRange(explicit)
  if (!event.start || !event.end) return null
  const start = event.start.minutes
  const end = event.end.minutes
  if (end <= start) return null
  const periods = settings.periods || []
  const hits = periods.filter((period) => {
    const periodStart = timeToMinutes(period.start)
    const periodEnd = timeToMinutes(period.end)
    return periodStart < end && periodEnd > start
  })
  if (!hits.length) return null
  return {
    startPeriod: hits[0].index,
    endPeriod: hits[hits.length - 1].index
  }
}

function mergeWeeks(left, right) {
  return [...new Set([...(left || []), ...(right || [])])].sort((a, b) => a - b)
}

function toEventEntry(event) {
  const start = event.start
  const end = event.end || event.start
  if (!start) return null
  const allDay = Boolean(start.allDay)
  return {
    kind: 'event',
    title: event.summary || '未命名活动',
    locationText: event.location,
    date: start.key,
    startTime: allDay ? '00:00' : `${String(start.date.getHours()).padStart(2, '0')}:${String(start.date.getMinutes()).padStart(2, '0')}`,
    endTime: allDay
      ? '23:59'
      : `${String((end || start).date.getHours()).padStart(2, '0')}:${String((end || start).date.getMinutes()).padStart(2, '0')}`,
    allDay,
    repeatWeekly: false,
    note: event.description,
    color: ''
  }
}

function expandWeeklyEvent(event, settings) {
  const base = toEventEntry(event)
  if (!base) return []
  if (!/FREQ=WEEKLY/i.test(event.rrule || '')) return [base]
  const startWeek = weekNumberFor(event.start.key, settings.termStart)
  const weeks = classWeeks(event, settings)
  if (weeks.length <= 1) return [base]
  return weeks.slice(0, MAX_EVENT_OCCURRENCES).map((week) => ({
    ...base,
    date: addDays(event.start.key, (week - startWeek) * 7)
  }))
}

/**
 * ICS 导入主入口。settings 用于把起止时间映射到节次，并计算周次。
 * @returns {{ entries: object[], errors: {line:number,message:string}[], stats: object }}
 */
function parseIcsCalendarMeta(text) {
  const meta = {}
  for (const line of unfold(text)) {
    const property = parseContentLine(line)
    if (!property) continue
    if (property.name === 'X-XMU-TERM-START') {
      const raw = String(property.value || '').trim()
      const matched = /^(\d{4})(\d{2})(\d{2})$/.exec(raw)
      if (matched) {
        const key = `${matched[1]}-${matched[2]}-${matched[3]}`
        if (!Number.isNaN(new Date(`${key}T00:00:00`).getTime())) meta.termStart = key
      }
    } else if (property.name === 'X-XMU-SEMESTER') {
      meta.semester = String(property.value || '').trim()
    }
  }
  return meta
}

export function parseIcsImport(text, settingsInput, mode = 'class') {
  const settings = settingsInput?.periods?.length
    ? settingsInput
    : createDefaultSettings()
  const meta = parseIcsCalendarMeta(text)
  const events = parseIcsEvents(text)
  if (!events.length) {
    return {
      entries: [],
      errors: [{ line: 0, message: '没有找到 VEVENT' }],
      meta,
      stats: { rows: 0, events: 0, courses: 0, activities: 0 }
    }
  }

  if (mode === 'exam') {
    try {
      return { ...examEntriesFromEvents(events), meta }
    } catch (error) {
      return { entries: [], errors: [{ line: 0, message: error.message }], meta, stats: { rows: 0 } }
    }
  }

  const errors = []
  const groups = new Map()
  const activities = []

  events.forEach((event, index) => {
    if (!event.summary && !event.start) {
      errors.push({ line: index + 1, message: '事件缺少标题与时间' })
      return
    }
    if (!isClassEvent(event)) {
      const expanded = expandWeeklyEvent(event, settings)
      if (!expanded.length) {
        errors.push({ line: index + 1, message: `活动「${event.summary || '未命名'}」缺少开始时间` })
        return
      }
      activities.push(...expanded)
      return
    }

    const start = event.start
    const weeks = classWeeks(event, settings)
    const periods = classPeriods(event, settings)
    const weekday = Number(event.x['X-XMU-WEEKDAY']) || (start ? isoWeekday(start.key) : 0)
    const title = event.summary || event.x['X-XMU-COURSE'] || ''
    const locationText = event.location || ''
    const teacher = parseTeacher(event)
    if (!title) {
      errors.push({ line: index + 1, message: '课程缺少名称（SUMMARY）' })
      return
    }
    if (!weekday || weekday < 1 || weekday > 7) {
      errors.push({ line: index + 1, message: `课程「${title}」无法识别星期` })
      return
    }
    if (!periods) {
      errors.push({ line: index + 1, message: `课程「${title}」无法识别节次，请检查时间和节次表` })
      return
    }
    if (!weeks.length) {
      errors.push({ line: index + 1, message: `课程「${title}」无法识别周次` })
      return
    }

    const key = [title, teacher, locationText, weekday, periods.startPeriod, periods.endPeriod].join('|')
    const existing = groups.get(key)
    if (existing) {
      existing.weeks = mergeWeeks(existing.weeks, weeks)
    } else {
      groups.set(key, {
        kind: 'class',
        title,
        teacher,
        locationText,
        weekday,
        startPeriod: periods.startPeriod,
        endPeriod: periods.endPeriod,
        weeks,
        note: '从 ICS 导入'
      })
    }
  })

  const classes = [...groups.values()].map((entry) => ({
    ...entry,
    weeks: [...new Set(entry.weeks)].sort((a, b) => a - b)
  }))
  const entries = [...classes, ...activities.slice(0, MAX_EVENT_OCCURRENCES)]
  return {
    entries,
    errors,
    meta,
    stats: {
      rows: events.length,
      events: events.length,
      courses: classes.length,
      activities: activities.length,
      exams: 0
    }
  }
}
