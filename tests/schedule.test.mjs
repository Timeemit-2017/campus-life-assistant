import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  XMU_PERIODS,
  createDefaultSettings,
  datesOfWeek,
  detectTerm,
  isQuietTime,
  monthKeyOf,
  monthLabel,
  monthMatrixDates,
  shiftMonth,
  normalizePeriods,
  normalizeSettings,
  periodRangeLabel,
  periodWindow,
  startOfWeek,
  weekNumberFor
} from '../src/utils/xmuSchedule.js'
import {
  attachPlaces,
  createSampleEntries,
  findConflicts,
  findNextOccurrence,
  findUpcomingOccurrences,
  matchPlace,
  normalizeEntry,
  normalizePeriodRange,
  normalizeWeeks,
  normalizeShift,
  occurrenceStatus,
  occurrencesOn,
  partitionScheduleEntries,
  reminderFor,
  termCourseOccurrences,
  validateEntry
} from '../src/utils/schedule.js'

const PLACES = [
  {
    id: 6,
    name: '群贤一',
    aliases: [],
    campus: 'siming',
    x: 0.3,
    y: 0.4,
    lat: 24.43,
    lng: 118.09
  },
  {
    id: 382382,
    name: '群贤二',
    aliases: ['群二'],
    campus: 'siming',
    x: 0.31,
    y: 0.41,
    lat: 24.431,
    lng: 118.091
  },
  {
    id: 2000,
    name: '德旺图书馆',
    aliases: ['德旺'],
    campus: 'xiangan',
    x: 0.5,
    y: 0.5,
    lat: 24.6,
    lng: 118.3
  },
  {
    id: 2063,
    name: '学信楼',
    aliases: ['西部片区2号楼', '西部片区二号楼', '信息学院2号楼', '西二教学楼'],
    campus: 'xiangan',
    x: 0.07,
    y: 0.82,
    lat: 24.604231,
    lng: 118.299801
  },
  {
    id: 2064,
    name: '启信楼',
    aliases: ['西部片区4号楼', '西部片区四号楼', '信息学院4号楼'],
    campus: 'xiangan',
    x: 0.09,
    y: 0.76,
    lat: 24.60533,
    lng: 118.300236
  },
  {
    id: 2038,
    name: '益海嘉里楼',
    aliases: ['西部片区3号楼', '西部片区三号楼', '信息学院3号楼', '嘉信楼'],
    campus: 'xiangan',
    x: 0.11,
    y: 0.79,
    lat: 24.604708,
    lng: 118.300927
  },
  {
    id: 2065,
    name: '正信楼',
    aliases: ['西部片区1号楼', '西部片区一号楼', '信息学院1号楼'],
    campus: 'xiangan',
    x: 0.09,
    y: 0.86,
    lat: 24.6035575,
    lng: 118.3004218
  },
  {
    id: 2066,
    name: '智信楼',
    aliases: ['西部片区5号楼', '西部片区五号楼', '信息学院5号楼'],
    campus: 'xiangan',
    x: 0.14,
    y: 0.75,
    lat: 24.6055733,
    lng: 118.3015229
  },
  {
    id: 2067,
    name: '睿信楼',
    aliases: ['西部片区6号楼', '西部片区六号楼', '信息学院6号楼'],
    campus: 'xiangan',
    x: 0.1,
    y: 0.7,
    lat: 24.6064361,
    lng: 118.300513
  },
  {
    id: 382462,
    name: '庄汉水楼（南强二）',
    aliases: [],
    campus: 'siming',
    x: 0.33,
    y: 0.42,
    lat: 24.432,
    lng: 118.092
  },
  {
    id: 390021,
    name: '海韵教学楼',
    aliases: [],
    campus: 'siming',
    x: 0.2,
    y: 0.8,
    lat: 24.42,
    lng: 118.08
  }
]

const SETTINGS = {
  ...createDefaultSettings(new Date('2026-12-09T10:00:00')),
  termStartMode: 'manual',
  termStart: '2026-12-07'
}

test('节次表与官方来源保持 11 节', () => {
  assert.equal(XMU_PERIODS.length, 11)
  assert.equal(XMU_PERIODS[0].start, '08:00')
  assert.equal(XMU_PERIODS[10].end, '21:45')
  assert.deepEqual(periodRangeLabel(1, 2), '第1-2节')
  assert.deepEqual(periodRangeLabel(3, 3), '第3节')
  assert.deepEqual(periodWindow(1, 2, SETTINGS), {
    startTime: '08:00',
    endTime: '09:40',
    startMinutes: 480,
    endMinutes: 580
  })
})

test('周次与日期计算以周一为起点', () => {
  assert.equal(startOfWeek('2026-12-09'), '2026-12-07')
  assert.deepEqual(datesOfWeek('2026-12-07'), [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
    '2026-12-13'
  ])
  assert.equal(weekNumberFor('2026-12-09', '2026-12-07'), 1)
  assert.equal(weekNumberFor('2026-12-14', '2026-12-07'), 2)
  assert.equal(weekNumberFor('2026-12-02', '2026-12-07'), 0)
})

test('周次文本支持区间、列表与单双周', () => {
  assert.deepEqual(normalizeWeeks('1-3'), [1, 2, 3])
  assert.deepEqual(normalizeWeeks('1-6单'), [1, 3, 5])
  assert.deepEqual(normalizeWeeks('1-6双周'), [2, 4, 6])
  assert.deepEqual(normalizeWeeks('1-2, 4, 6-7'), [1, 2, 4, 6, 7])
  assert.deepEqual(normalizeWeeks([2, 1, 2]), [1, 2])
  assert.deepEqual(normalizeWeeks(''), [])
})

test('节次范围支持字符串、数组与对象', () => {
  assert.deepEqual(normalizePeriodRange('1-2节'), { startPeriod: 1, endPeriod: 2 })
  assert.deepEqual(normalizePeriodRange([3, 4]), { startPeriod: 3, endPeriod: 4 })
  assert.deepEqual(normalizePeriodRange({ start: 5, end: 6 }), { startPeriod: 5, endPeriod: 6 })
  assert.deepEqual(normalizePeriodRange('4-2'), { startPeriod: 2, endPeriod: 4 })
})

test('地点匹配优先最长名称并可限定校区', () => {
  const matched = matchPlace('群贤二 404', PLACES)
  assert.equal(matched.placeId, 382382)
  assert.equal(matched.placeName, '群贤二')
  assert.equal(matched.campus, 'siming')

  const nanqiang = matchPlace('南强二 301', PLACES)
  assert.equal(nanqiang.placeId, 382462)
  assert.equal(nanqiang.placeName, '庄汉水楼（南强二）')

  const xiangan = matchPlace('翔安 德旺图书馆 305', PLACES)
  assert.equal(xiangan.placeId, 2000)
  assert.equal(xiangan.campus, 'xiangan')

  assert.equal(matchPlace('', PLACES), null)
  assert.equal(matchPlace('不存在的教室', PLACES), null)
  // 西部片区 1-6 号楼都有明确别名；未收录的 9 号楼宁可为空
  assert.equal(matchPlace('西部片区9号楼101', PLACES), null)
  assert.equal(matchPlace('西部片区1号楼101', PLACES)?.placeName, '正信楼')
  assert.equal(matchPlace('西部片区2号楼108', PLACES)?.placeName, '学信楼')
  assert.equal(matchPlace('西部片区3号楼101', PLACES)?.placeName, '益海嘉里楼')
  assert.equal(
    matchPlace('西部片区4号楼205 / 西部片区4号楼102', PLACES)?.placeName,
    '启信楼'
  )
  assert.equal(matchPlace('西部片区5号楼101', PLACES)?.placeName, '智信楼')
  assert.equal(matchPlace('西部片区6号楼101', PLACES)?.placeName, '睿信楼')
  assert.equal(matchPlace('学信楼108', PLACES)?.placeName, '学信楼')
  // 模糊兜底可以补全“图书馆”，但不会把多地点整串认错
  assert.equal(matchPlace('图书馆', PLACES)?.placeName, '德旺图书馆')
})

test('课程按周次/星期展开，考试与活动按日期展开', () => {
  const entries = [
    {
      id: 'c1',
      kind: 'class',
      title: '高等数学',
      locationText: '群贤二 404',
      weekday: 3,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1, 2, 3]
    },
    {
      id: 'e1',
      kind: 'exam',
      title: '期末考试',
      locationText: '群贤二 404',
      date: '2026-12-09',
      startTime: '09:00',
      endTime: '11:00'
    },
    {
      id: 'v1',
      kind: 'event',
      title: '社团例会',
      locationText: '德旺图书馆',
      date: '2026-12-09',
      startTime: '19:00',
      endTime: '20:30',
      repeatWeekly: false
    }
  ]
  const items = occurrencesOn('2026-12-09', entries, SETTINGS)
  assert.equal(items.length, 3)
  assert.equal(items[0].id, 'c1')
  assert.equal(items[0].timeText, '第1-2节 08:00-09:40')
  assert.equal(items[1].startMinutes, 540)
  assert.equal(items[2].kind, 'event')

  const nextWeek = occurrencesOn('2026-12-16', entries, SETTINGS)
  assert.equal(nextWeek.some((item) => item.id === 'c1'), true)
  assert.equal(nextWeek.some((item) => item.id === 'e1'), false)
})

test('学期课表忽略周次过滤，只保留对应星期的课程', () => {
  const entries = [
    {
      id: 'c1',
      kind: 'class',
      title: '高等数学',
      weekday: 3,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1, 2, 3]
    },
    {
      id: 'c2',
      kind: 'class',
      title: '大学物理',
      weekday: 4,
      startPeriod: 3,
      endPeriod: 4,
      weeks: [5]
    },
    {
      id: 'e1',
      kind: 'exam',
      title: '期末考试',
      date: '2027-01-06',
      startTime: '09:00',
      endTime: '11:00'
    }
  ]
  const laterWeekKey = '2027-01-06'
  assert.equal(occurrencesOn(laterWeekKey, entries, SETTINGS).some((item) => item.id === 'c1'), false)
  const termClasses = termCourseOccurrences(laterWeekKey, entries, SETTINGS)
  assert.deepEqual(termClasses.map((item) => item.id), ['c1'])
  assert.equal(termClasses[0].date, laterWeekKey)
  assert.equal(termClasses[0].timeText, '第1-2节 08:00-09:40')
  assert.equal(termClasses[0].startMinutes, 480)
})

test('清单归档会区分已完成、已过期与手动归档', () => {
  const now = new Date('2026-12-18T12:00:00')
  const entries = [
    { id: 'expired-event', kind: 'event', title: '过期活动', date: '2026-12-18', startTime: '09:00', endTime: '10:00' },
    { id: 'ongoing-event', kind: 'event', title: '进行中活动', date: '2026-12-18', startTime: '09:00', endTime: '13:00' },
    { id: 'done-event', kind: 'event', title: '已完成活动', date: '2026-12-18', startTime: '09:00', endTime: '13:00', completedDates: ['2026-12-18'] },
    { id: 'manual-event', kind: 'event', title: '手动归档活动', date: '2026-12-20', startTime: '09:00', endTime: '10:00', archived: true },
    { id: 'repeat-event', kind: 'event', title: '每周活动', date: '2026-12-17', startTime: '09:00', endTime: '10:00', repeatWeekly: true },
    { id: 'expired-exam', kind: 'exam', title: '过期考试', date: '2026-12-18', startTime: '08:00', endTime: '10:00' },
    { id: 'active-class', kind: 'class', title: '在读课程', weekday: 3, startPeriod: 1, endPeriod: 2, weeks: [1, 2, 3] },
    { id: 'expired-class', kind: 'class', title: '结课课程', weekday: 3, startPeriod: 1, endPeriod: 2, weeks: [1, 2] },
    { id: 'done-class', kind: 'class', title: '已完成课程', weekday: 4, startPeriod: 1, endPeriod: 2, weeks: [1], completedDates: ['2026-12-10'] }
  ]
  const { active, archived } = partitionScheduleEntries(entries, SETTINGS, now)
  assert.deepEqual(active.map((item) => item.id).sort(), ['active-class', 'ongoing-event', 'repeat-event'])
  const reasons = Object.fromEntries(archived.map((item) => [item.id, item.archiveReason]))
  assert.deepEqual(reasons, {
    'done-class': 'completed',
    'done-event': 'completed',
    'expired-class': 'expired',
    'expired-event': 'expired',
    'expired-exam': 'expired',
    'manual-event': 'manual'
  })
})

test('每周重复活动会在后续同一天出现', () => {
  const event = {
    id: 'r1',
    kind: 'event',
    title: '每周训练',
    locationText: '海韵教学楼',
    date: '2026-12-02',
    startTime: '18:00',
    endTime: '19:00',
    repeatWeekly: true
  }
  assert.equal(occurrencesOn('2026-12-09', [event], SETTINGS).length, 1)
  assert.equal(occurrencesOn('2026-12-10', [event], SETTINGS).length, 0)
})

test('状态与倒计时覆盖未开始/进行中/已结束', () => {
  const occurrence = {
    date: '2026-12-09',
    startMinutes: 600,
    endMinutes: 660
  }
  const before = occurrenceStatus(occurrence, new Date('2026-12-09T09:40:00'))
  assert.equal(before.state, 'upcoming')
  assert.equal(before.minutesUntil, 20)
  const ongoing = occurrenceStatus(occurrence, new Date('2026-12-09T10:30:00'))
  assert.equal(ongoing.state, 'ongoing')
  assert.equal(ongoing.minutesLeft, 30)
  const ended = occurrenceStatus(occurrence, new Date('2026-12-09T11:00:00'))
  assert.equal(ended.state, 'ended')
})

test('下一项日程跳过已结束条目', () => {
  const entries = [
    {
      id: 'c1',
      kind: 'class',
      title: '早课',
      locationText: '群贤二',
      weekday: 3,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1]
    }
  ]
  const next = findNextOccurrence(entries, SETTINGS, new Date('2026-12-09T10:00:00'))
  assert.equal(next, null)

  const later = findNextOccurrence(entries, SETTINGS, new Date('2026-12-09T07:00:00'))
  assert.equal(later.id, 'c1')
  assert.equal(later.status.state, 'upcoming')
})

test('提醒按课程/活动阈值触发，并尊重静默时段', () => {
  const item = {
    id: 'c1',
    kind: 'class',
    title: '早课',
    date: '2026-12-09',
    startMinutes: 600,
    endMinutes: 660,
    timeText: '第1-2节'
  }
  const due = reminderFor(item, SETTINGS, new Date('2026-12-09T09:40:00'))
  assert.equal(due.kind, 'class')
  assert.equal(due.minutes, 20)

  const tooEarly = reminderFor(item, SETTINGS, new Date('2026-12-09T09:00:00'))
  assert.equal(tooEarly, null)

  const quiet = {
    ...SETTINGS,
    quietHours: { enabled: true, start: '09:00', end: '12:00' }
  }
  assert.equal(reminderFor(item, quiet, new Date('2026-12-09T09:40:00')), null)
  assert.equal(isQuietTime(9 * 60 + 30, quiet.quietHours), true)
  assert.equal(isQuietTime(12 * 60, quiet.quietHours), false)
})

test('课表冲突检测只在同星期、同周次、节次重叠时触发', () => {
  const entries = [
    {
      id: 'a',
      kind: 'class',
      title: 'A',
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1, 2]
    },
    {
      id: 'b',
      kind: 'class',
      title: 'B',
      weekday: 1,
      startPeriod: 2,
      endPeriod: 3,
      weeks: [2, 3]
    },
    {
      id: 'c',
      kind: 'class',
      title: 'C',
      weekday: 2,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1, 2]
    }
  ]
  const conflicts = findConflicts(entries)
  assert.equal(conflicts.length, 1)
  assert.equal(conflicts[0].aId, 'a')
  assert.equal(conflicts[0].bId, 'b')
})

test('表单校验覆盖必填项与时间顺序', () => {
  const classErrors = validateEntry(
    { kind: 'class', title: '', weekday: 1, startPeriod: 1, endPeriod: 2, weeks: [] },
    SETTINGS
  )
  assert.ok(classErrors.includes('请填写名称'))
  assert.ok(classErrors.includes('请填写上课周次，例如「1-16周」'))
  assert.equal(classErrors.includes('请填写上课地点'), false)

  const onlineClass = validateEntry(
    {
      kind: 'class',
      title: '线上课程',
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1],
      locationText: ''
    },
    SETTINGS
  )
  assert.deepEqual(onlineClass, [])

  const eventErrors = validateEntry(
    {
      kind: 'event',
      title: '活动',
      date: '2026-12-09',
      startTime: '20:00',
      endTime: '19:00',
      allDay: false
    },
    SETTINGS
  )
  assert.ok(eventErrors.includes('结束时间需要晚于开始时间'))
})

test('示例数据能匹配校园地点并落库', () => {
  const sample = createSampleEntries(new Date('2026-12-09T10:00:00'))
  const attached = attachPlaces(sample, PLACES)
  assert.equal(attached.length, 5)
  const math = attached.find((entry) => entry.title === '高等数学 A')
  assert.equal(math.placeId, 382382)
  assert.equal(math.campus, 'siming')
})

test('设置归一化会修复非法节次并保留合法自定义项', () => {
  const settings = normalizeSettings({
    termStart: '2026-12-07',
    periods: [
      { index: 1, start: '08:00', end: '08:45' },
      { index: 2, start: '09:00', end: '08:00' }
    ],
    reminderMinutes: { class: 10, exam: 20, event: 5 },
    quietHours: { enabled: true, start: '23:00', end: '07:00' }
  })
  assert.equal(settings.periods.length, 1)
  assert.equal(settings.reminderMinutes.class, 10)
  assert.equal(settings.quietHours.enabled, true)
  assert.equal(normalizePeriods([]).length, 11)
})

import {
  IMPORT_EXAM_SAMPLE,
  IMPORT_SAMPLE,
  mergeClassEntries,
  mergeImportedEntries,
  parsePeriods,
  parseScheduleImport,
  parseWeekday
} from '../src/utils/scheduleImport.js'
import { parseIcsImport } from '../src/utils/ics.js'
import { walkingEstimate } from '../src/utils/map.js'
import { holidayFor, isHoliday, isMakeupWorkday } from '../src/utils/holidays.js'
import { collectDueReminders, reminderOffsets } from '../src/utils/reminders.js'

test('教务课表 CSV 能按表头解析为课程条目', () => {
  const result = parseScheduleImport(IMPORT_SAMPLE)
  assert.equal(result.errors.length, 0)
  assert.equal(result.entries.length, 3)
  const math = result.entries.find((entry) => entry.title === '高等数学 A')
  assert.equal(math.weekday, 1)
  assert.equal(math.startPeriod, 1)
  assert.equal(math.endPeriod, 2)
  assert.equal(math.locationText, '群贤二 404')
  assert.deepEqual(math.weeks, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
})

test('无表头的制表符课表能按内容识别列', () => {
  const text = [
    '高等数学 A\t陈老师\t1-16周\t周一\t1-2节\t群贤二 404',
    '大学英语\t林老师\t1-16周\t星期三\t3-4节\t庄汉水楼（南强二）301'
  ].join('\n')
  const result = parseScheduleImport(text)
  assert.equal(result.errors.length, 0)
  assert.equal(result.entries.length, 2)
  assert.equal(result.entries[0].weekday, 1)
  assert.equal(result.entries[1].weekday, 3)
  assert.equal(result.entries[1].locationText, '庄汉水楼（南强二）301')
})

test('HTML 表格导入在无 DOMParser 时也有兜底解析', () => {
  const html = `<table><tr><th>课程名称</th><th>周次</th><th>星期</th><th>节次</th><th>地点</th></tr>
    <tr><td>数据结构</td><td>1-16周</td><td>周五</td><td>5-6节</td><td>海韵教学楼 201</td></tr></table>`
  const result = parseScheduleImport(html)
  assert.equal(result.entries.length, 1)
  assert.equal(result.entries[0].title, '数据结构')
  assert.equal(result.entries[0].weekday, 5)
})

test('多段节次会拆成多条课程，星期写法可归一化', () => {
  const ranges = parsePeriods('第1-2节,5-6节')
  assert.deepEqual(ranges, [
    { startPeriod: 1, endPeriod: 2 },
    { startPeriod: 5, endPeriod: 6 }
  ])
  assert.equal(parseWeekday('星期一'), 1)
  assert.equal(parseWeekday('周三'), 3)
  assert.equal(parseWeekday('Sunday'), 7)
  assert.equal(parseWeekday('7'), 7)
})

test('导入合并会去重，替换模式保留考试与活动', () => {
  const existing = [
    {
      id: 'c1',
      kind: 'class',
      title: '高等数学 A',
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1, 2],
      locationText: '群贤二 404'
    },
    { id: 'e1', kind: 'exam', title: '期中考试', date: '2026-12-20' },
    { id: 'v1', kind: 'event', title: '社团例会', date: '2026-12-09' }
  ]
  const imported = [
    {
      kind: 'class',
      title: '高等数学 A',
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1, 2],
      locationText: '群贤二 404'
    },
    {
      kind: 'class',
      title: '大学英语',
      weekday: 3,
      startPeriod: 3,
      endPeriod: 4,
      weeks: [1, 2],
      locationText: '南强二 301'
    }
  ]
  const merged = mergeClassEntries(existing, imported, 'merge')
  assert.equal(merged.added, 1)
  assert.equal(merged.duplicates, 1)
  assert.equal(merged.entries.length, 4)

  const replaced = mergeClassEntries(existing, imported, 'replace')
  assert.equal(replaced.entries.some((entry) => entry.id === 'c1'), false)
  assert.equal(replaced.entries.some((entry) => entry.id === 'e1'), true)
  assert.equal(replaced.entries.some((entry) => entry.id === 'v1'), true)
  assert.equal(replaced.entries.filter((entry) => entry.kind === 'class').length, 2)
})

const ICS_SETTINGS = {
  ...createDefaultSettings(new Date('2026-09-07T10:00:00')),
  termStart: '2026-09-07'
}

function icsStamp(days, time) {
  const date = new Date(2026, 8, 7 + days)
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}T${time}`
}

function xmuEvent(week, start = '080000', end = '094000') {
  const days = (week - 1) * 7
  return [
    'BEGIN:VEVENT',
    `UID:class-${week}@test`,
    `DTSTART:${icsStamp(days, start)}`,
    `DTEND:${icsStamp(days, end)}`,
    'SUMMARY:高等数学 A',
    'LOCATION:群贤二 404',
    'DESCRIPTION:教师: 陈老师',
    'X-XMU-KIND:class',
    `X-XMU-WEEKS:${week}`,
    'X-XMU-WEEKDAY:1',
    'X-XMU-PERIODS:1-2',
    'X-XMU-TEACHER:陈老师',
    'END:VEVENT'
  ].join('\r\n')
}

test('ICS 扩展字段可还原课程并合并多周事件', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//test//CN',
    xmuEvent(1),
    xmuEvent(2),
    'BEGIN:VEVENT',
    'UID:event-1@test',
    `DTSTART:${icsStamp(2, '190000')}`,
    `DTEND:${icsStamp(2, '203000')}`,
    'SUMMARY:社团例会',
    'LOCATION:德旺图书馆',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n')
  const result = parseIcsImport(ics, ICS_SETTINGS)
  assert.equal(result.errors.length, 0)
  assert.equal(result.stats.courses, 1)
  assert.equal(result.stats.activities, 1)
  const course = result.entries.find((entry) => entry.kind === 'class')
  assert.equal(course.title, '高等数学 A')
  assert.equal(course.teacher, '陈老师')
  assert.equal(course.locationText, '群贤二 404')
  assert.equal(course.weekday, 1)
  assert.equal(course.startPeriod, 1)
  assert.equal(course.endPeriod, 2)
  assert.deepEqual(course.weeks, [1, 2])
  const activity = result.entries.find((entry) => entry.kind === 'event')
  assert.equal(activity.title, '社团例会')
  assert.equal(activity.date, '2026-09-09')
  assert.equal(activity.startTime, '19:00')
})

test('通用 ICS 的每周重复事件会按周展开为活动', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:weekly@test',
    'DTSTART:20260907T190000',
    'DTEND:20260907T203000',
    'RRULE:FREQ=WEEKLY;UNTIL=20261005',
    'SUMMARY:每周训练',
    'LOCATION:海韵教学楼',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n')
  const result = parseIcsImport(ics, ICS_SETTINGS)
  assert.equal(result.entries.length, 5)
  assert.equal(result.entries.every((entry) => entry.kind === 'event'), true)
  assert.deepEqual(
    result.entries.map((entry) => entry.date),
    ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05']
  )
})

test('ICS 可被主导入器自动识别，折叠行也能解析', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:fold@test',
    'DTSTART:20260907T100000',
    'DTEND:20260907T114000',
    'SUMMARY:一门名字很长的课程用于测试折',
    ' 行后的解析',
    'LOCATION:群贤二 404',
    'X-XMU-KIND:class',
    'X-XMU-WEEKS:1-2',
    'X-XMU-WEEKDAY:1',
    'X-XMU-PERIODS:3-4',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n')
  const result = parseScheduleImport(ics, { settings: ICS_SETTINGS })
  assert.equal(result.errors.length, 0)
  assert.equal(result.entries.length, 1)
  assert.equal(result.entries[0].title, '一门名字很长的课程用于测试折行后的解析')
  assert.deepEqual(result.entries[0].weeks, [1, 2])
})

test('混合导入合并会去重课程，并保留活动', () => {
  const existing = [
    {
      id: 'c1',
      kind: 'class',
      title: '高等数学 A',
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1],
      locationText: '群贤二 404'
    },
    { id: 'v1', kind: 'event', title: '已有活动', date: '2026-09-09', startTime: '19:00', endTime: '20:30', locationText: '德旺图书馆' }
  ]
  const imported = [
    {
      kind: 'class',
      title: '高等数学 A',
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1],
      locationText: '群贤二 404'
    },
    {
      kind: 'event',
      title: '社团例会',
      date: '2026-09-09',
      startTime: '19:00',
      endTime: '20:30',
      locationText: '德旺图书馆'
    }
  ]
  const merged = mergeImportedEntries(existing, imported, 'merge')
  assert.equal(merged.added, 1)
  assert.equal(merged.duplicates, 1)
  assert.equal(merged.entries.filter((entry) => entry.kind === 'event').length, 2)
})

test('翔安西部片区楼栋与别名已补全', () => {
  const data = JSON.parse(
    fs.readFileSync(new URL('../src/data/campus/xiangan.json', import.meta.url), 'utf8')
  )
  const ids = data.places.map((place) => place.id)
  assert.equal(new Set(ids).size, ids.length)

  const xinxin = data.places.find((place) => place.name === '学信楼')
  assert.ok(xinxin)
  assert.ok(xinxin.aliases.includes('西部片区2号楼'))
  assert.ok(xinxin.aliases.includes('西二教学楼'))
  assert.ok(Number.isFinite(xinxin.x) && Number.isFinite(xinxin.y))

  const qixin = data.places.find((place) => place.name === '启信楼')
  assert.ok(qixin)
  assert.ok(qixin.aliases.includes('西部片区4号楼'))
  assert.ok(Number.isFinite(qixin.x) && Number.isFinite(qixin.y))

  const xuewu = data.places.find((place) => place.name === '学武楼')
  assert.ok(xuewu.aliases.includes('1号教学楼'))
  const kunluan = data.places.find((place) => place.name === '坤銮楼')
  assert.ok(kunluan.aliases.includes('2号教学楼'))

  const yihai = data.places.find((place) => place.name === '益海嘉里楼')
  assert.ok(yihai)
  assert.ok(yihai.aliases.includes('西部片区3号楼'))
  assert.ok(yihai.aliases.includes('嘉信楼'))
  assert.equal(yihai.officialId, 391273)
  assert.ok(Number.isFinite(yihai.x) && Number.isFinite(yihai.y))

  for (const [name, alias] of [
    ['正信楼', '西部片区1号楼'],
    ['学信楼', '西部片区2号楼'],
    ['益海嘉里楼', '西部片区3号楼'],
    ['启信楼', '西部片区4号楼'],
    ['智信楼', '西部片区5号楼'],
    ['睿信楼', '西部片区6号楼']
  ]) {
    const place = data.places.find((item) => item.name === name)
    assert.ok(place, `${name} missing`)
    assert.ok(place.aliases.includes(alias), `${name} alias missing`)
    assert.ok(Number.isFinite(place.x) && Number.isFinite(place.y), `${name} xy missing`)
  }
})

test('考试 CSV 可一键解析为考试条目', () => {
  const result = parseScheduleImport(IMPORT_EXAM_SAMPLE, { mode: 'exam' })
  assert.equal(result.errors.length, 0)
  assert.equal(result.entries.length, 3)
  assert.equal(result.stats.exams, 3)
  const first = result.entries[0]
  assert.equal(first.kind, 'exam')
  assert.equal(first.title, '数据结构')
  assert.equal(first.date, '2026-01-05')
  assert.equal(first.startTime, '09:00')
  assert.equal(first.endTime, '11:00')
  assert.equal(first.locationText, '群贤二 404')
  const session = result.entries.find((entry) => entry.title === '大学物理B（下）')
  assert.equal(session.startTime, '09:00')
  assert.equal(session.endTime, '11:00')
})

test('考试 JSON 与 ICS 均可导入', () => {
  const json = JSON.stringify({
    exams: [
      {
        title: '高等数学',
        date: '2026-01-15',
        startTime: '09:00',
        endTime: '11:00',
        location: '群贤二 404'
      }
    ]
  })
  const fromJson = parseScheduleImport(json, { mode: 'exam' })
  assert.equal(fromJson.entries.length, 1)
  assert.equal(fromJson.entries[0].kind, 'exam')

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:exam-1@test',
    'DTSTART:20261230T103000',
    'DTEND:20261230T123000',
    'SUMMARY:数据结构',
    'LOCATION:学武楼（1号楼）A206',
    'X-XMU-KIND:exam',
    'X-XMU-SEAT:32',
    'X-XMU-EXAM-TYPE:期末考试',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n')
  const fromIcs = parseIcsImport(ics, ICS_SETTINGS, 'exam')
  assert.equal(fromIcs.errors.length, 0)
  assert.equal(fromIcs.entries.length, 1)
  assert.equal(fromIcs.entries[0].kind, 'exam')
  assert.equal(fromIcs.entries[0].date, '2026-12-30')
  assert.equal(fromIcs.entries[0].startTime, '10:30')
  assert.equal(fromIcs.entries[0].endTime, '12:30')
  assert.ok(fromIcs.entries[0].note.includes('座位: 32'))
})

test('考试导入支持追加去重与替换全部考试', () => {
  const existing = [
    {
      id: 'c1',
      kind: 'class',
      title: '高等数学',
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1],
      locationText: '群贤二 404'
    },
    {
      id: 'e1',
      kind: 'exam',
      title: '数据结构',
      date: '2026-12-30',
      startTime: '10:30',
      endTime: '12:30',
      locationText: '学武楼（1号楼）A206'
    }
  ]
  const imported = [
    {
      kind: 'exam',
      title: '数据结构',
      date: '2026-12-30',
      startTime: '10:30',
      endTime: '12:30',
      locationText: '学武楼（1号楼）A206'
    },
    {
      kind: 'exam',
      title: '离散数学',
      date: '2027-01-06',
      startTime: '14:00',
      endTime: '16:00',
      locationText: '坤銮楼（2号楼）A302'
    }
  ]
  const merged = mergeImportedEntries(existing, imported, 'merge', 'exam')
  assert.equal(merged.added, 1)
  assert.equal(merged.duplicates, 1)
  assert.equal(merged.entries.filter((entry) => entry.kind === 'exam').length, 2)
  assert.equal(merged.entries.some((entry) => entry.kind === 'class'), true)

  const replaced = mergeImportedEntries(existing, imported, 'replace', 'exam')
  assert.equal(replaced.entries.filter((entry) => entry.kind === 'exam').length, 2)
  assert.equal(replaced.entries.some((entry) => entry.id === 'e1'), false)
  assert.equal(replaced.entries.some((entry) => entry.kind === 'class'), true)
})

test('考试无地点也允许导入或保存', () => {
  const errors = validateEntry(
    {
      kind: 'exam',
      title: '线上考试',
      date: '2026-01-05',
      startTime: '09:00',
      endTime: '11:00',
      locationText: ''
    },
    SETTINGS
  )
  assert.deepEqual(errors, [])
})

test('月历矩阵从周一开始并覆盖 42 天', () => {
  const dates = monthMatrixDates('2026-12')
  assert.equal(dates.length, 42)
  assert.equal(dates[0], '2026-11-30')
  assert.equal(dates[41], '2027-01-10')
  assert.equal(dates[2], '2026-12-02')
  assert.equal(monthKeyOf('2026-12-09'), '2026-12')
  assert.equal(monthLabel('2026-12'), '2026年12月')
  assert.equal(shiftMonth('2026-12', 1), '2027-01')
  assert.equal(shiftMonth('2026-01', -1), '2025-12')
})

test('步行距离估算返回米数与分钟', () => {
  const estimate = walkingEstimate(
    { lat: 24.6042, lng: 118.2998 },
    { lat: 24.6053, lng: 118.3002 }
  )
  assert.ok(estimate)
  assert.ok(estimate.meters > 50)
  assert.ok(estimate.minutes >= 1)
  assert.equal(walkingEstimate(null, { lat: 1, lng: 1 }), null)
})

test('校历自动识别学期与手动覆盖', () => {
  const detected = detectTerm(new Date('2026-12-09T10:00:00'))
  assert.equal(detected.code, '20261')
  assert.equal(detected.start, '2026-09-07')

  const auto = createDefaultSettings(new Date('2026-12-09T10:00:00'))
  assert.equal(auto.termStartMode, 'auto')
  assert.equal(auto.termStart, '2026-09-07')

  const manual = normalizeSettings(
    {
      termStartMode: 'manual',
      manualTermStart: '2026-09-14',
      termStart: '2026-12-07'
    },
    new Date('2026-12-09T10:00:00')
  )
  assert.equal(manual.termStartMode, 'manual')
  assert.equal(manual.termStart, '2026-09-14')
})

test('ICS 元数据可以带出开学日期与学期', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'X-XMU-TERM-START:20260907',
    'X-XMU-SEMESTER:20261',
    'BEGIN:VEVENT',
    'UID:meta@test',
    'DTSTART:20260907T080000',
    'DTEND:20260907T094000',
    'SUMMARY:高等数学 A',
    'LOCATION:群贤二 404',
    'X-XMU-KIND:class',
    'X-XMU-WEEKS:1',
    'X-XMU-WEEKDAY:1',
    'X-XMU-PERIODS:1-2',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n')
  const result = parseIcsImport(ics, ICS_SETTINGS, 'class')
  assert.equal(result.meta.termStart, '2026-09-07')
  assert.equal(result.meta.semester, '20261')
  assert.equal(result.entries.length, 1)
})

test('法定节假日与调休标记可查询', () => {
  assert.equal(isHoliday('2026-10-01'), true)
  assert.equal(holidayFor('2026-10-01').name, '国庆节')
  assert.equal(isMakeupWorkday('2026-10-10'), true)
  assert.equal(isHoliday('2026-09-25'), true)
  assert.equal(holidayFor('2026-12-09'), null)
})

test('调课支持复制/移动单门课程与整天课程', () => {
  const entries = [
    {
      id: 'c1',
      kind: 'class',
      title: '高等数学',
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      weeks: [1],
      locationText: '群贤二 404'
    },
    {
      id: 'c2',
      kind: 'class',
      title: '大学英语',
      weekday: 1,
      startPeriod: 3,
      endPeriod: 4,
      weeks: [1],
      locationText: '南强二 301'
    }
  ]
  const copyOne = normalizeShift({
    mode: 'copy',
    sourceDate: '2026-12-07',
    targetDate: '2026-12-08',
    classIds: ['c1']
  })
  assert.ok(copyOne)
  const sourceCopy = occurrencesOn('2026-12-07', entries, SETTINGS, [copyOne])
  assert.equal(sourceCopy.filter((item) => item.kind === 'class').length, 2)
  const targetCopy = occurrencesOn('2026-12-08', entries, SETTINGS, [copyOne])
  assert.equal(targetCopy.length, 1)
  assert.equal(targetCopy[0].id, 'c1')
  assert.equal(targetCopy[0].shifted, true)
  assert.equal(targetCopy[0].weekday, 2)
  assert.equal(targetCopy[0].date, '2026-12-08')

  const moveAll = normalizeShift({
    mode: 'move',
    sourceDate: '2026-12-07',
    targetDate: '2026-12-09',
    classIds: ['c1', 'c2']
  })
  const sourceMove = occurrencesOn('2026-12-07', entries, SETTINGS, [moveAll])
  assert.equal(sourceMove.filter((item) => item.kind === 'class').length, 0)
  const targetMove = occurrencesOn('2026-12-09', entries, SETTINGS, [moveAll])
  assert.equal(targetMove.filter((item) => item.kind === 'class').length, 2)
  assert.equal(targetMove[0].shiftMode, 'move')

  assert.equal(
    normalizeShift({
      mode: 'move',
      sourceDate: '2026-12-07',
      targetDate: '2026-12-07',
      classIds: ['c1']
    }),
    null
  )
})

test('保存再读取时，留空继承提醒设置，0 关闭常规提醒，自定义分钟数不变', () => {
  for (const value of [undefined, null, '', '  ']) {
    const saved = normalizeEntry({ kind: 'class', reminderMinutes: value })
    const restored = normalizeEntry(saved)
    assert.equal(restored.reminderMinutes, null)
    assert.deepEqual(reminderOffsets(restored, SETTINGS), [30])
    assert.deepEqual(reminderOffsets({ kind: 'event', reminderMinutes: value }, SETTINGS), [15])
  }
  const exam = normalizeEntry({ kind: 'exam', reminderMinutes: '0' })
  assert.deepEqual(reminderOffsets(normalizeEntry(exam), SETTINGS), [1440])
  const event = normalizeEntry({ kind: 'event', reminderMinutes: '25' })
  assert.deepEqual(reminderOffsets(normalizeEntry(event), SETTINGS), [25])
})

test('备份写入区分默认、关闭和自定义提醒', async (t) => {
  const { randomBytes } = await import('node:crypto')
  process.env.SCHEDULE_AES_KEY = randomBytes(32).toString('base64')
  t.after(() => { delete process.env.SCHEDULE_AES_KEY })
  let snapshot
  const collection = {
    where() { return this },
    limit() { return this },
    orderBy() { return this },
    get() { return { data: snapshot ? [snapshot] : [] } },
    add(payload) { snapshot = payload },
    remove() { snapshot = null }
  }
  globalThis.uniCloud = {
    database: () => ({ collection: () => collection }),
    callFunction: ({ name }) => ({
      result: { code: 0, data: name === 'user-login' ? { openid: 'student' } : { userId: 'uni_student' } }
    })
  }
  t.after(() => { delete globalThis.uniCloud })
  const { main } = await import('../uniCloud-aliyun/cloudfunctions/schedule-backup/index.js')
  const entries = [null, '', 0, 25].map((reminderMinutes, index) => ({
    id: 'event-' + index, kind: 'event', title: '社团例会', reminderMinutes
  }))
  const identity = { clientKey: 'wx_student', code: 'mock' }
  const result = await main({ action: 'save', ...identity, entries, settings: SETTINGS })
  assert.equal(result.code, 0)
  assert.equal(snapshot.entries, undefined)
  for (const clientKey of ['local_abc_123', 'device_abc_123']) {
    for (const action of ['load', 'save', 'delete']) {
      assert.equal((await main({ action, clientKey, entries, settings: SETTINGS })).code, 401)
    }
  }
  const save = { action: 'save', ...identity, entries, settings: SETTINGS }
  assert.equal((await main({ ...save, entries: [entries[0], entries[0]] })).code, 400)
  assert.equal((await main({ ...save, shifts: [null] })).code, 400)
  assert.equal((await main({ action: 'load', clientKey: 'wx_student' })).code, 401)
  assert.equal((await main({ action: 'load', clientKey: 'wx_other', code: 'mock' })).code, 401)
  assert.equal((await main({ action: 'load', clientKey: 'uni_other', uniIdToken: 'mock' })).code, 401)
  const { data } = await main({ action: 'load', ...identity })
  assert.deepEqual(data.entries.map((item) => item.reminderMinutes), [null, null, 0, 25])
  process.env.SCHEDULE_AES_KEY = randomBytes(32).toString('base64')
  assert.equal((await main({ action: 'load', ...identity })).code, 503)
  assert.equal((await main({ action: 'delete', ...identity })).code, 0)
  assert.equal((await main({ action: 'load', ...identity })).data, null)
})

test('日程提醒支持单项提前时间与考试一天提醒', () => {
  const event = {
    id: 'v1',
    kind: 'event',
    title: '社团例会',
    date: '2026-12-09',
    startTime: '10:00',
    endTime: '11:00',
    reminderMinutes: 15,
    locationText: '德旺图书馆'
  }
  const due = collectDueReminders([event], SETTINGS, [], new Date('2026-12-09T09:45:00'))
  assert.equal(due.length, 1)
  assert.equal(due[0].title, '活动提醒')
  assert.equal(due[0].minutes, 15)

  assert.deepEqual(reminderOffsets({ kind: 'exam', reminderMinutes: null }, SETTINGS), [30, 1440])
  assert.deepEqual(reminderOffsets({ kind: 'event', reminderMinutes: 0 }, SETTINGS), [])
})

test('upcoming schedule rail collects nearest items across dates', () => {
  const entries = [
    { id: 'a', kind: 'event', title: 'A', date: '2026-12-10', startTime: '09:00', endTime: '10:00' },
    { id: 'b', kind: 'event', title: 'B', date: '2026-12-11', startTime: '09:00', endTime: '10:00' },
    { id: 'c', kind: 'event', title: 'C', date: '2026-12-12', startTime: '09:00', endTime: '10:00', completedDates: ['2026-12-12'] },
    { id: 'd', kind: 'event', title: 'D', date: '2026-12-13', startTime: '09:00', endTime: '10:00' }
  ]
  const upcoming = findUpcomingOccurrences(entries, SETTINGS, new Date('2026-12-09T10:00:00'), 14, 3, [])
  assert.deepEqual(upcoming.map((item) => item.id), ['a', 'b', 'd'])
  assert.equal(upcoming[0].date, '2026-12-10')
})
