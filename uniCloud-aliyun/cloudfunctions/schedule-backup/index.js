'use strict'

const db = uniCloud.database()
const crypto = require('crypto')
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

// 云函数独立部署，保留客户端区分的 null（继承）和 0（关闭）。
function normalizeReminderMinutes(value) {
  if (value == null || String(value).trim() === '') return null
  const minutes = Number(value)
  return Number.isFinite(minutes) ? Math.min(240, Math.max(0, Math.round(minutes))) : null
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
        reminderMinutes: normalizeReminderMinutes(entry.reminderMinutes),
        color: text(entry.color, 16),
        completedDates: Array.isArray(entry.completedDates)
          ? entry.completedDates.filter(key => /^\d{4}-\d{2}-\d{2}$/.test(key)) : []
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
        if (item.kind === 'event') {
          item.icon = text(entry.icon, 24)
          item.archived = Boolean(entry.archived)
          item.followLocation = Boolean(entry.followLocation)
          const point = entry.freePoint
          if (point && [point.x, point.y, point.lat, point.lng].every(Number.isFinite)) {
            const { x, y, lat, lng, campus } = point
            item.freePoint = { x, y, lat, lng, campus: text(campus, 10) }
          }
        }
      }
      return item.title ? item : null
    })
    .filter(Boolean)
}

function sanitizeShifts(shifts) {
  if (!Array.isArray(shifts)) return []
  return shifts.filter(shift => shift?.id && Array.isArray(shift.classIds)).map(shift => ({
    id: text(shift.id, 80),
    classIds: shift.classIds.map(id => text(id, 80)),
    sourceDate: text(shift.sourceDate, 10),
    targetDate: text(shift.targetDate, 10),
    mode: shift.mode === 'move' ? 'move' : 'copy',
    createdAt: Number(shift.createdAt) || Date.now()
  }))
}

function seal(value, key, clientKey) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(clientKey))
  const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}

function unseal(snapshot, key, clientKey) {
  const data = Buffer.from(snapshot, 'base64')
  const cipher = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
  cipher.setAAD(Buffer.from(clientKey))
  cipher.setAuthTag(data.subarray(12, 28))
  return JSON.parse(Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString())
}

// 登录账号必须与本次云端核验的身份一致，不能只凭客户端提供的账号 ID 读写。
async function ownsSnapshot({ clientKey, code, uniIdToken }) {
  if (clientKey.startsWith('wx_') && code) {
    const { result } = await uniCloud.callFunction({ name: 'user-login', data: { code } })
    return result?.code === 0 && result.data?.openid && clientKey === 'wx_' + result.data.openid
  }
  if (clientKey.startsWith('uni_') && uniIdToken) {
    const { result } = await uniCloud.callFunction({ name: 'phone-profile', data: { uniIdToken } })
    return result?.code === 0 && clientKey === result.data?.userId
  }
  return false
}

exports.main = async (event) => {
  const action = event && event.action
  const clientKey = event && event.clientKey
  if (!clientKey || typeof clientKey !== 'string' || clientKey.length > 80) {
    return { code: 400, message: '缺少有效的 clientKey' }
  }
  if (!await ownsSnapshot(event)) return { code: 401, message: '无法确认备份所属账号，请重新登录' }
  const collection = db.collection(COLLECTION)
  if (action === 'delete') {
    await collection.where({ clientKey }).remove()
    return { code: 0 }
  }
  const key = Buffer.from(process.env.SCHEDULE_AES_KEY || '', 'base64')

  if (action === 'save') {
    if (key.length !== 32) return { code: 503, message: '未配置备份加密密钥' }
    if (event.entries?.length > MAX_ENTRIES) return { code: 400, message: '日程超过 500 条' }
    const entries = sanitizeEntries(event.entries)
    if (!entries.length) return { code: 400, message: '没有可备份的日程' }
    if (entries.length !== event.entries.length) return { code: 400, message: '日程不完整，请检查后重试' }
    const settings = sanitizeSettings(event.settings)
    const shifts = sanitizeShifts(event.shifts)
    const ids = new Set(entries.map(entry => entry.id))
    if (ids.has('') || ids.size !== entries.length || !settings.termStart) {
      return { code: 400, message: '日程编号或学期设置无效' }
    }
    if (event.shifts != null && (!Array.isArray(event.shifts) || shifts.length !== event.shifts.length)) {
      return { code: 400, message: '调课记录不完整' }
    }
    const payload = {
      clientKey,
      snapshot: seal({ entries, settings, shifts }, key, clientKey),
      count: entries.length,
      updatedAt: Date.now()
    }
    if (Buffer.byteLength(JSON.stringify(payload)) > MAX_BYTES) {
      return { code: 400, message: '备份数据过大，请精简课表后重试' }
    }
    const existing = await collection.where({ clientKey }).limit(1).get()
    if (existing.data && existing.data.length) {
      await collection.doc(existing.data[0]._id).set(payload)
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
    if (record?.snapshot) {
      try {
        const data = unseal(record.snapshot, key, clientKey)
        return { code: 0, data: { ...data, updatedAt: record.updatedAt, count: record.count } }
      } catch {
        return { code: 503, message: '备份解密失败，请检查服务端密钥' }
      }
    }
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
