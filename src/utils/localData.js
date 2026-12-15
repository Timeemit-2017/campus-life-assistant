import { STORAGE_KEYS } from './storage.js'
import { clearAccountSession } from './account.js'

const privateKeys = [STORAGE_KEYS.CLOUD_CLIENT_KEY, STORAGE_KEYS.MAP_MIGRATION]
const keys = Object.values(STORAGE_KEYS)

export function localSnapshot() {
  const data = {}
  for (const key of keys) {
    if (privateKeys.includes(key)) continue
    const value = uni.getStorageSync(key)
    if (value == null || value === '') continue
    if (key === STORAGE_KEYS.ACCOUNT_PROFILE) {
      const { nickname, provider, createdAt } = value
      data[key] = { nickname, provider, createdAt }
    } else data[key] = value
  }
  return { version: 1, exportedAt: new Date().toISOString(), data }
}

export function exportLocalData(format) {
  const snapshot = localSnapshot()
  if (format === 'json') return JSON.stringify(snapshot, null, 2)
  const rows = ['存储项,序号,数据(JSON)']
  for (const [key, value] of Object.entries(snapshot.data)) {
    const values = Array.isArray(value) ? value : [value]
    values.forEach((item, index) => {
      const json = JSON.stringify(item).replace(/"/g, '""')
      rows.push(key + ',' + (index + 1) + ',"' + json + '"')
    })
  }
  return '\uFEFF' + rows.join('\r\n')
}

export function clearLocalData() {
  const failed = clearAccountSession()
  for (const key of keys) {
    try {
      uni.removeStorageSync(key)
    } catch {
      failed.push(key)
    }
  }
  return failed
}
