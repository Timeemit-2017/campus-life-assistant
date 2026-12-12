'use strict'

const db = uniCloud.database()
const COLLECTION = 'schedule_snapshots'
const MAX_ENTRIES = 500
const MAX_BYTES = 200 * 1024

function text(value, max = 120) {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function sanitizeSettings(input) {
  const source = input && typeof input === 'object' ? input : {}
  const periods = Array.isArray(source.periods)
    ? source.periods
        .filter(
          (period) =>
            period &&
            Number.isInteger(period.index) &&
            typeof period.start === 'string' &&
            typeof period.end === 'string'
        )
        .slice(0, 20)
        .map((period) => ({
          index: period.index,
          start: text(period.start, 8),
          end: text(period.end, 8)
        }))
    : []
  const reminder = source.reminderMinutes && typeof source.reminderMinutes === 'object'
    ? source.reminderMinutes
    : {}
  const quiet = source.quietHours && typeof source.quietHours === 'object' ? source.quietHours : {}
  return {
    termStartMode: source.termStartMode === 'manual' ? 'manual' : 'auto',
    manualTermStart: text(source.manualTermStart, 10),
    autoTermStart: text(source.autoTermStart, 10),
    autoTermCode: text(source.autoTermCode, 10),
    autoTermSource: text(source.autoTermSource, 20),
    termCode: text(source.termCode, 10),
    termStart: text(source.termStart, 10),
    periods,
    reminderMinutes: {
      class: Number(reminder.class) || 0,
      exam: Number(reminder.exam) || 0,
      event: Number(reminder.event) || 0
    },
    quietHours: {
      enabled: Boolean(quiet.enabled),
      start: text(quiet.start, 8),
      end: text(quiet.end, 8)
    }
  }
}

function sanitizeEntries(input) {
  if (!Array.isArray(input)) return []
  return input
    .slice(0, MAX_ENTRIES)
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null
      const item = {
        id: text(entry.id, 80),
        kind: ['class', 'exam', 'event'].includes(entry.kind) ? entry.kind : 'event',
        title: text(entry.title, 80),
        teacher: text(entry.teacher, 60),
        locationText: text(entry.locationText, 120),
        placeId: entry.placeId ?? null,
        placeName: text(entry.placeName, 120),
        campus: ['siming', 'xiangan'].includes(entry.campus) ? entry.campus : '',
        note: text(entry.note, 200),
        reminderMinutes: Number.isFinite(Number(entry.reminderMinutes))
          ? Math.min(240, Math.max(0, Math.round(Number(entry.reminderMinutes))))
          : null,
        color: text(entry.color, 16)
      }
      if (item.kind === 'class') {
        item.weekday = Number(entry.weekday) || 1
        item.startPeriod = Number(entry.startPeriod) || 1
        item.endPeriod = Number(entry.endPeriod) || item.startPeriod
        item.weeks = Array.isArray(entry.weeks)
          ? entry.weeks.map(Number).filter((week) => Number.isInteger(week)).slice(0, 30)
          : []
      } else {
        item.date = text(entry.date, 10)
        item.startTime = text(entry.startTime, 8)
        item.endTime = text(entry.endTime, 8)
        item.allDay = Boolean(entry.allDay)
        item.repeatWeekly = Boolean(entry.repeatWeekly)
      }
      return item.title ? item : null
    })
    .filter(Boolean)
}

exports.main = async (event) => {
  const action = event && event.action
  const clientKey = event && event.clientKey
  if (!clientKey || typeof clientKey !== 'string' || clientKey.length > 80) {
    return { code: 400, message: '缺少有效的 clientKey' }
  }
  const collection = db.collection(COLLECTION)

  if (action === 'save') {
    const entries = sanitizeEntries(event.entries)
    if (!entries.length) return { code: 400, message: '没有可备份的日程' }
    const payload = {
      clientKey,
      entries,
      settings: sanitizeSettings(event.settings),
      count: entries.length,
      updatedAt: Date.now()
    }
    if (JSON.stringify(payload).length > MAX_BYTES) {
      return { code: 400, message: '备份数据过大，请精简课表后重试' }
    }
    const existing = await collection.where({ clientKey }).limit(1).get()
    if (existing.data && existing.data.length) {
      await collection.doc(existing.data[0]._id).update(payload)
    } else {
      await collection.add(payload)
    }
    return { code: 0, data: { updatedAt: payload.updatedAt, count: entries.length } }
  }

  if (action === 'load') {
    const result = await collection
      .where({ clientKey })
      .orderBy('updatedAt', 'desc')
      .limit(1)
      .get()
    const record = (result.data && result.data[0]) || null
    return {
      code: 0,
      data: record
        ? {
            entries: record.entries || [],
            settings: record.settings || null,
            updatedAt: record.updatedAt || 0,
            count: record.count || 0
          }
        : null
    }
  }

  return { code: 400, message: '未知操作' }
}
