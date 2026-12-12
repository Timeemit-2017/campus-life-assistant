import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'

function createLocalAccount() {
  return {
    userId: `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    nickname: '本地同学',
    provider: 'local',
    createdAt: Date.now()
  }
}

export function loadAccount() {
  const account = getStorage(STORAGE_KEYS.ACCOUNT_PROFILE, null)
  return account && typeof account === 'object' && account.userId ? account : null
}

export function ensureAccount() {
  const account = loadAccount()
  if (account) return account
  const created = createLocalAccount()
  setStorage(STORAGE_KEYS.ACCOUNT_PROFILE, created)
  return created
}

export function saveAccount(account) {
  if (!account?.userId) return false
  return setStorage(STORAGE_KEYS.ACCOUNT_PROFILE, account)
}

export function updateNickname(nickname) {
  const account = ensureAccount()
  const next = { ...account, nickname: String(nickname || '').trim().slice(0, 16) || account.nickname }
  saveAccount(next)
  return next
}

export function accountUserId() {
  return loadAccount()?.userId || ''
}

/**
 * 微信小程序登录：uni.login 拿 code → uniCloud 云函数换 openid。
 * H5/App 不做假手机号登录，继续使用本地账号。
 */
export async function loginWithWechat() {
  // #ifdef MP-WEIXIN
  if (typeof uniCloud === 'undefined' || typeof uniCloud.callFunction !== 'function') {
    throw new Error('当前环境未启用 uniCloud，请先在 HBuilderX 关联云空间')
  }
  const login = await new Promise((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: resolve,
      fail: reject
    })
  })
  if (!login?.code) throw new Error('微信登录未返回 code')
  const response = await uniCloud.callFunction({
    name: 'user-login',
    data: { code: login.code }
  })
  const result = response?.result ?? response
  if (!result || result.code !== 0 || !result.data?.openid) {
    throw new Error(result?.message || '微信登录失败')
  }
  const account = {
    userId: `wx_${result.data.openid}`,
    nickname: '微信同学',
    provider: 'wechat',
    openid: result.data.openid,
    createdAt: Date.now()
  }
  saveAccount(account)
  return account
  // #endif
  // #ifndef MP-WEIXIN
  throw new Error('当前端使用本地账号；微信小程序端支持微信登录')
  // #endif
}
