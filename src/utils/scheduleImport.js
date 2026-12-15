import { parseIcsImport } from './ics.js'
import { parseCourseJson, parseCourseRows } from './scheduleCourseImport.js'
import { parseExamJson, parseExamRows } from './scheduleExamImport.js'

export { parseWeekday, parsePeriods, parseWeeksCell } from './scheduleCourseImport.js'
export { normalizeExamDate, parseExamTimes } from './scheduleExamImport.js'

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
      const entries = parseCourseJson(source)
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

  return mode === 'exam' ? parseExamRows(source) : parseCourseRows(source)
}

function normalizeKey(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, '')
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

/** 仅当本次含有相同类型的记录时才替换，避免空表或混合 ICS 清空已有日程。 */
function mergeEntries(existing, imported, mode, replaceKind, keyFor) {
  const replace = mode === 'replace' && imported.some(entry => entry.kind === replaceKind)
  const entries = replace ? existing.filter(entry => entry.kind !== replaceKind) : [...existing]
  const seen = new Set(entries.map(keyFor))
  let duplicates = 0
  for (const entry of imported) {
    const key = keyFor(entry)
    if (seen.has(key)) {
      duplicates += 1
      continue
    }
    seen.add(key)
    entries.push(entry)
  }
  return { entries, added: imported.length - duplicates, duplicates }
}

export function mergeClassEntries(existing, imported, mode = 'merge') {
  const courses = imported.filter(entry => entry.kind === 'class')
  return mergeEntries(existing, courses, mode, 'class', entryImportKey)
}

export function mergeImportedEntries(existing, imported, mode = 'merge', replaceKind = 'class') {
  return mergeEntries(existing, imported, mode, replaceKind, entryScheduleKey)
}
