import { makeId, normalizeEntry, normalizeWeeks } from './scheduleEntries.js'
import { addDays, dateKey } from './xmuSchedule.js'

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
