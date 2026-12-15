import { STORAGE_KEYS } from './storage.js'
import { normalizeEntry, normalizeShift, validateEntry, SCHEDULE_KINDS } from './schedule.js'
import { normalizeSettings, isValidDateKey } from './xmuSchedule.js'

export function restoreLocalSchedule(payload) {
  if (!Array.isArray(payload?.entries) || !payload.entries.length || !payload.settings ||
      !isValidDateKey(payload.settings.termStart)) throw new Error('备份不完整')
  const settings = normalizeSettings(payload.settings)
  // 关联账单只属于本机；同一活动恢复时保留，其他设备的编号不生效。
  const local = uni.getStorageSync(STORAGE_KEYS.SCHEDULE_ENTRIES)
  const links = new Map((Array.isArray(local) ? local : [])
    .filter(item => item?.kind === 'event').map(item => [item.id, item.billIds]))
  const entries = payload.entries.map(raw => {
    if (!raw?.id || !SCHEDULE_KINDS.includes(raw.kind) ||
        validateEntry(raw, settings).length) throw new Error('备份中有无效日程')
    return normalizeEntry({ ...raw, billIds: links.get(raw.id) })
  })
  if (new Set(entries.map(item => item.id)).size !== entries.length) throw new Error('日程编号重复')
  const shifts = (payload.shifts || []).map(normalizeShift)
  if (shifts.some(shift => !shift)) throw new Error('备份中有无效调课记录')

  const changes = [
    [STORAGE_KEYS.SCHEDULE_ENTRIES, entries],
    [STORAGE_KEYS.SCHEDULE_SETTINGS, settings],
    [STORAGE_KEYS.SCHEDULE_SHIFTS, shifts]
  ]
  const previous = changes.map(([key]) => uni.getStorageSync(key))
  let saved = 0
  try {
    for (const [key, value] of changes) {
      uni.setStorageSync(key, value)
      saved++
    }
  } catch {
    for (let index = saved - 1; index >= 0; index--) {
      const key = changes[index][0]
      const value = previous[index]
      if (value == null || value === '') uni.removeStorageSync(key)
      else uni.setStorageSync(key, value)
    }
    throw new Error('恢复失败，已还原本机日程')
  }
}
