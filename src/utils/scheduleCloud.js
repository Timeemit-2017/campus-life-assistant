import { loadAccount, wechatLoginCode } from './account.js'

const FUNCTION_NAME = 'schedule-backup'

export function cloudAvailable() {
  return typeof uniCloud !== 'undefined' && typeof uniCloud.callFunction === 'function'
}

export function getCloudClientKey(account = loadAccount()) {
  if (account?.provider === 'wechat' || account?.provider === 'phone') return account.userId
  return ''
}

async function backupIdentity() {
  const account = loadAccount()
  const clientKey = getCloudClientKey(account)
  if (!clientKey) throw new Error('请先登录微信或手机账号')
  if (account.provider === 'wechat') return { clientKey, code: await wechatLoginCode() }
  // 手机账号的登录凭证由 uniCloud SDK 随请求附带。
  return { clientKey }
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
    const identity = await backupIdentity()
    const response = await uniCloud.callFunction({
      name: FUNCTION_NAME,
      data: { action, ...identity, ...payload }
    })
    if (getCloudClientKey() !== identity.clientKey) throw new Error('账号已切换，请重新操作')
    return unwrap(response)
  } catch (error) {
    throw new Error(readableError(error))
  }
}

export async function backupSchedule(entries, settings, shifts = []) {
  const schedule = entries.map(({ billIds, ...entry }) => entry)
  const data = await call('save', { entries: schedule, settings, shifts })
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
    shifts: data.shifts || [],
    updatedAt: Number(data.updatedAt) || 0
  }
}

export async function deleteScheduleBackup() {
  await call('delete')
}
