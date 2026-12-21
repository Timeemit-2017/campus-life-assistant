import { XMU_TERM_CALENDAR } from './xmuSchedule.js'

const prefix = /^XMU1(?::|%3A)/i

export function isBookmark(source) {
  return prefix.test(source)
}

export function parseBookmark(source) {
  // 部分手机把 XMU1: 当作网址，复制时会小写协议名并转义 JSON。
  // 只解码转义的数组，避免改写原始课程名里的 %、+ 或 %20。
  const payload = source.replace(prefix, '').trim()
  const [semester, rows] = JSON.parse(/^%5B/i.test(payload) ? decodeURIComponent(payload) : payload)
  if (typeof semester !== 'string' || !/^\d{4}(?:-\d{4}-)?[123]$/.test(semester) ||
      !Array.isArray(rows) || !rows.length || rows.length > 3000) throw Error('课表格式异常')
  const code = semester.replace(/-\d{4}-/, '')
  const meta = { semester: code, termStart: XMU_TERM_CALENDAR[code]?.start, source: '厦大校历' }
  const groups = new Map()
  const errors = []
  rows.forEach((row, i) => {
    if (!Array.isArray(row) || row.length !== 8 ||
        row.some(v => v != null && !['string', 'number'].includes(typeof v))) throw Error('课程字段异常')
    const [title, day, start, end, mask, room, teacher, course] = row.map(v => String(v ?? '').trim())
    const weekday = Number(day), startPeriod = Number(start), endPeriod = Number(end)
    const weeks = Array.from(mask, (bit, index) => bit === '1' ? index + 1 : 0).filter(Boolean)
    if (!title || !/^[1-7]$/.test(day) || !Number.isInteger(startPeriod) || !Number.isInteger(endPeriod) ||
        startPeriod < 1 || startPeriod > endPeriod || endPeriod > 20 ||
        !/^[01]+$/.test(mask) || !weeks.length || weeks[weeks.length - 1] > 30) {
      errors.push({ line: i + 1, message: (title || '未命名课程') + ' 的星期、节次或周次不完整' })
      return
    }
    const key = JSON.stringify([course, title, weekday, startPeriod, endPeriod, weeks])
    if (!groups.has(key)) groups.set(key, {
      entry: { kind: 'class', title, weekday, startPeriod, endPeriod, weeks, note: '从厦大教务导入' },
      rooms: new Set(), teachers: new Set()
    })
    const group = groups.get(key)
    if (room) group.rooms.add(room)
    teacher.split(/[,，]/).map(t => t.trim()).filter(Boolean).forEach(t => group.teachers.add(t))
  })
  const entries = Array.from(groups.values(), ({ entry, rooms, teachers }) => ({
    ...entry, locationText: [...rooms].join(' / '), teacher: [...teachers].join(', ')
  }))
  return { entries, errors, meta, stats: { rows: rows.length, courses: entries.length } }
}
