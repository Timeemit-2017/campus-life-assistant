/**
 * uniCloud 课表备份/恢复。
 *
 * 刻意保持“可选能力”：
 * - 未关联云空间、云端不可用时只提示，不阻塞本地课表；
 * - 使用本地随机 clientKey 区分设备，正式上线应换成 uni-id 登录态；
 * - 只备份课表与设置，不包含教务账号密码或账单等敏感数据。
 */
import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'
import { loadAccount } from './account.js'

const FUNCTION_NAME = 'schedule-backup'

export function cloudAvailable() {
  return typeof uniCloud !== 'undefined' && typeof uniCloud.callFunction === 'function'
}

export function getCloudClientKey() {
  const account = loadAccount()
  if (account?.userId) return account.userId
  const saved = getStorage(STORAGE_KEYS.CLOUD_CLIENT_KEY, '')
  if (saved) return saved
  const key = `device_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
  setStorage(STORAGE_KEYS.CLOUD_CLIENT_KEY, key)
  return key
}

function unwrap(response) {
  const result = response && typeof response === 'object' && 'result' in response
    ? response.result
    : response
  if (!result || typeof result !== 'object') throw new Error('云端返回格式异常')
  if (result.code !== 0) throw new Error(result.message || '云端操作失败')
  return result.data
}

function readableError(error) {
  const message = String(error?.message || error?.errMsg || '')
  if (/space|provider|uniCloud|未配置|not found|fail/i.test(message))
    return '云端未配置或云函数未部署，请先在 HBuilderX 关联 uniCloud 云空间并上传 schedule-backup 云函数'
  return message || '云端操作失败'
}

async function call(action, payload = {}) {
  if (!cloudAvailable()) {
    throw new Error('当前环境未启用 uniCloud，请使用 HBuilderX 关联云空间后重试')
  }
  try {
    const response = await uniCloud.callFunction({
      name: FUNCTION_NAME,
      data: { action, clientKey: getCloudClientKey(), ...payload }
    })
    return unwrap(response)
  } catch (error) {
    throw new Error(readableError(error))
  }
}

export async function backupSchedule(entries, settings) {
  const data = await call('save', { entries, settings })
  return {
    updatedAt: Number(data?.updatedAt) || Date.now(),
    count: Number(data?.count) || (Array.isArray(entries) ? entries.length : 0)
  }
}

export async function restoreSchedule() {
  const data = await call('load')
  if (!data) return null
  return {
    entries: Array.isArray(data.entries) ? data.entries : [],
    settings: data.settings || null,
    updatedAt: Number(data.updatedAt) || 0
  }
}
