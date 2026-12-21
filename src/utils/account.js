import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'

function createLocalAccount() {
  return {
    userId: `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    nickname: '本地同学',
    avatar: '本',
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
  const saved = setStorage(STORAGE_KEYS.ACCOUNT_PROFILE, account)
  if (saved && typeof uni.$emit === 'function') uni.$emit('account:updated', account)
  return saved
}

export function updateNickname(nickname) {
  const account = ensureAccount()
  const name = Array.from(String(nickname || '').trim()).slice(0, 16).join('')
  const next = { ...account, nickname: name || account.nickname || '本地同学' }
  next.avatar = Array.from(next.nickname)[0]
  return saveAccount(next) ? next : account
}

export function accountUserId() {
  return loadAccount()?.userId || ''
}

function saveIdentity(userId, provider, name, details = {}) {
  const previous = ensureAccount()
  const sameUser = previous.userId === userId
  const local = previous.provider === 'local'
  const customName = previous.nickname && previous.nickname !== '本地同学'
  const nickname = (sameUser || local) && customName ? previous.nickname : name
  const profile = {
    userId, provider, nickname,
    avatar: Array.from(nickname)[0],
    createdAt: sameUser ? previous.createdAt : Date.now(),
    localProfile: local ? previous : previous.localProfile,
    ...details
  }
  if (!saveAccount(profile)) throw new Error('无法保存账号，请检查本机存储')
  return profile
}

let pendingWechatLogin
let revision = 0

function clearPhoneSession() {
  const failed = []
  // uniCloud 同时读取当前键和旧版驼峰键。
  for (const key of ['uni_id_token', 'uni_id_token_expired', 'uniIdToken']) {
    try {
      uni.removeStorageSync(key)
    } catch {
      failed.push(key)
    }
  }
  return failed
}

export function clearAccountSession() {
  revision++
  pendingWechatLogin = null
  return clearPhoneSession()
}

function requireCurrentLogin(start) {
  if (start !== revision) throw new Error('本次登录已取消')
}

// CLI 未关联服务空间时，SDK 也会提供始终报错的 callFunction 占位方法。
export function cloudAvailable() {
  if (typeof uniCloud === 'undefined' || typeof uniCloud.callFunction !== 'function') return false
  return typeof uniCloud.init !== 'function' || Boolean(uniCloud.config?.spaceId || uniCloud._isDefault)
}

export async function initializeAccount() {
  const profile = ensureAccount()
  // #ifdef MP-WEIXIN
  if (typeof uni.login === 'function' && cloudAvailable() && profile.provider !== 'phone') {
    try {
      return await loginWithWechat()
    } catch {
      return loadAccount() || profile
    }
  }
  // #endif
  return profile
}

export async function loginWithWechat() {
  // #ifdef MP-WEIXIN
  if (!pendingWechatLogin) {
    const start = revision
    pendingWechatLogin = exchangeWechatCode(start).finally(() => {
      if (start === revision) pendingWechatLogin = null
    })
  }
  return pendingWechatLogin
  // #endif
  // #ifndef MP-WEIXIN
  throw new Error('请在微信小程序内登录')
  // #endif
}

export async function wechatLoginCode() {
  // #ifdef MP-WEIXIN
  const login = await new Promise((resolve, reject) => {
    uni.login({ provider: 'weixin', success: resolve, fail: () => reject(new Error('微信登录失败，请重试')) })
  })
  if (!login?.code) throw new Error('微信未返回登录凭证')
  return login.code
  // #endif
  // #ifndef MP-WEIXIN
  throw new Error('请在微信小程序内登录')
  // #endif
}

// #ifdef MP-WEIXIN
async function exchangeWechatCode(start) {
  if (!cloudAvailable()) {
    throw new Error('微信登录尚未配置，可继续使用本地账号')
  }
  const code = await wechatLoginCode()
  requireCurrentLogin(start)
  const response = await uniCloud.callFunction({ name: 'user-login', data: { code } })
  requireCurrentLogin(start)
  const result = response?.result ?? response
  if (result?.code !== 0 || !result.data?.openid) throw new Error('微信登录失败，请稍后重试')
  const { openid } = result.data
  return saveIdentity('wx_' + openid, 'wechat', '微信同学', { openid })
}
// #endif

export function phoneLoginEnabled() {
  return import.meta.env?.VITE_PHONE_LOGIN === 'true' && cloudAvailable() && typeof uniCloud.importObject === 'function'
}

export function phoneLoginService(cloud) {
  if (!cloud) {
    if (!phoneLoginEnabled()) throw new Error('短信登录未启用')
    cloud = uniCloud
  }
  const identity = cloud.importObject('uni-id-co', { customUI: true })

  async function request(method, data, message) {
    try {
      const result = await identity[method](data)
      if (result?.errCode !== 0) throw new Error()
      return result
    } catch {
      throw new Error(message)
    }
  }

  function checkMobile(mobile) {
    if (!/^1[3-9]\d{9}$/.test(mobile)) throw new Error('请输入 11 位手机号')
  }

  async function captcha(forLogin = false, refresh = false) {
    const scene = forLogin ? 'login-by-sms' : 'send-sms-code'
    const method = refresh ? 'refreshCaptcha' : 'createCaptcha'
    const response = await request(method, { scene }, '图形码加载失败，请重试')
    if (!response.captchaBase64) throw new Error('图形码不可用')
    return response.captchaBase64
  }

  async function send(mobile, imageCode) {
    checkMobile(mobile)
    if (!imageCode?.trim()) throw new Error('请输入图形码')
    await request('sendSmsCode', {
      mobile, scene: 'login-by-sms', captcha: imageCode.trim()
    }, '发送失败，请核对图形码或稍后再试')
  }

  async function login(mobile, code, imageCode = '') {
    checkMobile(mobile)
    if (!/^\d{4,6}$/.test(code)) throw new Error('请输入短信验证码')
    const start = revision
    const data = { mobile, code }
    if (imageCode.trim()) data.captcha = imageCode.trim()
    await request('loginBySms', data, '登录失败，请核对验证码或重新获取')
    // SDK 管理登录态。档案只采用云函数确认的身份，不持久化手机号和验证码。
    try {
      requireCurrentLogin(start)
      const response = await cloud.callFunction({ name: 'phone-profile', data: {} })
      requireCurrentLogin(start)
      const profile = response?.result ?? response
      if (profile?.code !== 0 || !/^uni_[A-Za-z0-9_-]+$/.test(profile.data?.userId)) throw new Error()
      return saveIdentity(profile.data.userId, 'phone', '手机用户')
    } catch {
      clearPhoneSession()
      throw new Error('无法确认账号，请重试')
    }
  }

  async function logout() {
    const account = loadAccount()
    if (account?.provider !== 'phone') return account
    const start = revision
    try {
      await identity.logout()
    } catch {
      // 即使离线或凭证已过期，也应允许退出本机登录。
    }
    requireCurrentLogin(start)
    if (clearAccountSession().length) throw new Error('清除登录信息失败，请重试')
    const local = account?.localProfile || createLocalAccount()
    if (!saveAccount(local)) throw new Error('本地账号恢复失败')
    return local
  }

  return { captcha, send, login, logout }
}
