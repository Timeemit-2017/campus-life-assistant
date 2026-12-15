/**
 * 日程提醒引擎。
 *
 * - 每个日程可以用 reminderMinutes 覆盖默认提前量；
 * - 考试额外保留“提前一天”提醒；
 * - H5 在页面打开/后台标签页时用浏览器通知，其它端用前台 Toast；
 * - 真正的微信小程序关后台推送需要订阅消息模板与 uniCloud 定时云函数，
 *   这里只负责到点检测与本地通知，不伪造后台推送。
 */
import { addDays, dateKey, formatDateWithWeekday, isQuietTime, parseDateKey } from './xmuSchedule.js'
import {
  loadScheduleEntries,
  isCompleted,
  loadScheduleSettings,
  loadScheduleShifts,
  normalizeReminderMinutes,
  occurrencesOn
} from './schedule.js'
import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'

const DUE_WINDOW_MS = 2 * 60 * 1000
const LOG_KEEP_DAYS = 7

export function reminderOffsets(item, settings) {
  if (!item) return []
  const custom = normalizeReminderMinutes(item.reminderMinutes)
  const base = custom ?? (Number(settings?.reminderMinutes?.[item.kind]) || 0)
  const offsets = base > 0 ? [base] : []
  if (item.kind === 'exam') {
    const day = Math.max(base, 1440)
    if (!offsets.includes(day)) offsets.push(day)
  }
  return offsets
}

function reminderTitle(item) {
  return item.kind === 'exam' ? '考试提醒' : item.kind === 'class' ? '上课提醒' : '活动提醒'
}

function reminderBody(item) {
  const place = item.place?.name || item.locationText || ''
  const seat = item.kind === 'exam' && item.note ? ` · ${item.note.replace(/\n/g, ' ')}` : ''
  return `${item.title} · ${item.timeText}${place ? ' · ' + place : ''}${seat}`
}

export function collectDueReminders(entries, settings, shifts, now = new Date(), windowMs = DUE_WINDOW_MS) {
  const nowMs = now.getTime()
  const today = dateKey(now)
  const reminders = []
  const seen = new Set()
  for (let offset = 0; offset <= 2; offset += 1) {
    const key = addDays(today, offset)
    for (const item of occurrencesOn(key, entries, settings, shifts)) {
      if (isCompleted(item) || !Number.isFinite(item.startMinutes)) continue
      const startAt = parseDateKey(item.date).getTime() + item.startMinutes * 60000
      if (startAt <= nowMs) continue
      for (const minutes of reminderOffsets(item, settings)) {
        const triggerAt = startAt - minutes * 60000
        if (nowMs < triggerAt || nowMs >= triggerAt + windowMs) continue
        const logKey = `${item.id}:${item.date}:${minutes}`
        if (seen.has(logKey)) continue
        seen.add(logKey)
        reminders.push({
          key: logKey,
          title: reminderTitle(item),
          body: reminderBody(item),
          kind: item.kind,
          item,
          date: item.date,
          minutes,
          triggerAt,
          startAt,
          dateLabel: formatDateWithWeekday(item.date)
        })
      }
    }
  }
  return reminders
}

export function loadReminderLog() {
  const log = getStorage(STORAGE_KEYS.REMINDER_LOG, {})
  return log && typeof log === 'object' && !Array.isArray(log) ? log : {}
}

export function saveReminderLog(log) {
  return setStorage(STORAGE_KEYS.REMINDER_LOG, log)
}

function pruneLog(log, nowMs) {
  const cutoff = nowMs - LOG_KEEP_DAYS * 86400000
  const next = {}
  for (const [key, value] of Object.entries(log)) {
    if (Number(value) >= cutoff) next[key] = value
  }
  return next
}

export function showLocalReminder(reminder, navigate) {
  // #ifdef H5
  if (typeof window !== 'undefined' && typeof window.Notification === 'function') {
    if (window.Notification.permission === 'granted') {
      try {
        const notification = new window.Notification(reminder.title, {
          body: reminder.body,
          tag: reminder.key,
          renotify: false
        })
        if (navigate) notification.onclick = () => {
          window.focus()
          navigate()
          notification.close()
        }
        return
      } catch {}
    }
  }
  // #endif
  if (navigate) {
    uni.showModal({
      title: reminder.title, content: reminder.body,
      cancelText: '知道了', confirmText: '开始导航',
      success: result => { if (result.confirm) navigate() }
    })
    return
  }
  uni.showToast({
    title: `${reminder.title}：${reminder.body}`,
    icon: 'none',
    duration: 6000
  })
  // #ifndef H5
  uni.vibrateShort({ fail() {} })
  // #endif
}

export function runReminderCheck(now = new Date(), notify = showLocalReminder) {
  const entries = loadScheduleEntries()
  if (!entries.length) return []
  const settings = loadScheduleSettings()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  if (isQuietTime(nowMinutes, settings.quietHours)) return []
  const shifts = loadScheduleShifts()
  const due = collectDueReminders(entries, settings, shifts, now)
  if (!due.length) return []
  const log = pruneLog(loadReminderLog(), now.getTime())
  const fresh = due.filter((reminder) => !log[reminder.key])
  for (const reminder of fresh) {
    try {
      notify(reminder)
    } catch {}
    log[reminder.key] = now.getTime()
  }
  if (fresh.length) saveReminderLog(log)
  return fresh
}

export function requestNotificationPermission() {
  // #ifdef H5
  if (typeof window !== 'undefined' && typeof window.Notification === 'function') {
    return window.Notification.requestPermission()
  }
  return Promise.resolve('unsupported')
  // #endif
  // #ifndef H5
  return Promise.resolve('unsupported')
  // #endif
}

export function notificationPermission() {
  // #ifdef H5
  if (typeof window !== 'undefined' && typeof window.Notification === 'function') {
    return window.Notification.permission
  }
  return 'unsupported'
  // #endif
  // #ifndef H5
  return 'unsupported'
  // #endif
}
