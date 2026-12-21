import { parseIcsImport } from './ics.js'
import { BOOKMARK_PREFIX, parseBookmark } from './xmuBookmarkImport.js'
import { parseCourseJson, parseCourseRows } from './scheduleCourseImport.js'
import { parseExamJson, parseExamRows } from './scheduleExamImport.js'

export { parseWeekday, parsePeriods, parseWeeksCell } from './scheduleCourseImport.js'
export { normalizeExamDate, parseExamTimes } from './scheduleExamImport.js'

function scriptInstructions(page, button) {
  return Object.freeze([
    '在电脑浏览器安装 Tampermonkey，再到小夏网页版「设置 → 导入课表」安装导出脚本。',
    `登录 jw.xmu.edu.cn，打开「${page}」，点击右下角「${button}」，按提示选择学期。`,
    // #ifdef H5
    '在下方选择下载的 .ics 文件，核对后导入。Excel 文件仅读取首张表。',
    // #endif
    // #ifndef H5
    '把下载的 .ics 发给微信文件传输助手，在下方从聊天记录选择文件，核对后导入。'
    // #endif
  ])
}

export const IMPORT_INSTRUCTIONS = scriptInstructions('我的课表', '导出课表 ICS')

export const IMPORT_SAMPLE = `课程名称,教师,周次,星期,节次,地点
高等数学 A,陈老师,1-16周,周一,1-2节,群贤二 404
大学英语,林老师,1-16周,周三,3-4节,庄汉水楼（南强二）301
数据结构,王老师,1-16周,周五,5-6节,海韵教学楼 201`

export const IMPORT_EXAM_INSTRUCTIONS = scriptInstructions('考试安排', '导出考试 ICS')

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

  if (source.startsWith(BOOKMARK_PREFIX)) {
    try {
      if (mode === 'class') return parseBookmark(source)
    } catch {}
    const message = mode === 'class' ? '书签课表不完整，请重新复制' : '请切换到课表导入'
    return { entries: [], errors: [{ line: 1, message }], stats: { rows: 0, courses: 0 } }
  }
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
