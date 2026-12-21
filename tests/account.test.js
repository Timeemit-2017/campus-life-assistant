import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import {
  cloudAvailable, ensureAccount, loadAccount, initializeAccount, loginWithWechat,
  phoneLoginEnabled, phoneLoginService, updateNickname
} from '../src/utils/account.js'
import { clearLocalData, exportLocalData } from '../src/utils/localData.js'
import { backupSchedule, restoreSchedule, deleteScheduleBackup } from '../src/utils/scheduleCloud.js'

function device(t) {
  const store = new Map()
  globalThis.uni = {
    getStorageSync: key => store.get(key),
    setStorageSync: (key, value) => store.set(key, value),
    removeStorageSync: key => store.delete(key)
  }
  t.after(() => {
    delete globalThis.uni
    delete globalThis.uniCloud
  })
  return store
}

test('未关联云空间的 SDK 占位方法不会触发自动登录', async t => {
  device(t)
  let calls = 0
  uni.login = ({ success }) => { calls++; success({ code: 'sample' }) }
  globalThis.uniCloud = { init() {}, callFunction() { calls++ } }
  assert.equal(cloudAvailable(), false)
  assert.equal((await initializeAccount()).provider, 'local')
  await assert.rejects(loginWithWechat(), /尚未配置/)
  assert.equal(calls, 0)
  uniCloud.config = { spaceId: 'configured' }
  assert.equal(cloudAvailable(), true)
})

test('离线首次启动创建本机档案，支持中文昵称和首字头像', async t => {
  device(t)
  const local = await initializeAccount()
  assert.equal(local.provider, 'local')
  assert.equal(local.userId, ensureAccount().userId)
  assert.equal(local.avatar, '本')
  const user = updateNickname('  夏南  ')
  assert.equal(user.avatar, '夏')
  assert.equal(user.nickname, '夏南')
  assert.equal(phoneLoginEnabled(), false)
  assert.throws(() => phoneLoginService(), /未启用/)
})

test('本地档案不发起云端读写；手机登录后只备份日程，不上传账单关联', async t => {
  device(t)
  ensureAccount()
  const requests = []
  globalThis.uniCloud = {
    callFunction({ data }) {
      requests.push(data)
      return { result: { code: 0, data: { count: 1 } } }
    }
  }
  const events = [{ id: 'event', billIds: ['bill'] }]
  await assert.rejects(backupSchedule(events, {}), /登录/)
  await assert.rejects(restoreSchedule(), /登录/)
  await assert.rejects(deleteScheduleBackup(), /登录/)
  assert.equal(requests.length, 0)

  await mockPhone().service.login(mobile, '123456')
  await backupSchedule(events, {})
  await deleteScheduleBackup()
  assert.deepEqual(requests[0].entries, [{ id: 'event' }])
  assert.deepEqual(requests[1], { action: 'delete', clientKey: 'uni_example' })
  assert.deepEqual(events[0].billIds, ['bill'])
})

test('微信启动和手动登录共用一次请求，重新登录不重置昵称', async t => {
  device(t)
  const local = updateNickname('厦小安')
  let calls = 0
  uni.login = ({ success }) => success({ code: 'sample' })
  globalThis.uniCloud = {
    callFunction: async ({ name, data }) => {
      calls++
      assert.equal(name, 'user-login')
      assert.deepEqual(data, { code: 'sample' })
      return { result: { code: 0, data: { openid: 'sample-user' } } }
    }
  }
  const [silent, manual] = await Promise.all([initializeAccount(), loginWithWechat()])
  assert.equal(calls, 1)
  assert.deepEqual(silent, manual)
  assert.equal(silent.provider, 'wechat')
  assert.equal(silent.nickname, local.nickname)
  assert.equal(silent.localProfile.userId, local.userId)
  updateNickname('阿南')
  const again = await initializeAccount()
  assert.equal(again.nickname, '阿南')
  assert.equal(again.createdAt, silent.createdAt)
  assert.ok(!exportLocalData('json').includes('sample-user'))
})

test('微信拒绝、云端失败都保留原本机档案', async t => {
  device(t)
  const profile = ensureAccount()
  uni.login = ({ fail }) => fail()
  globalThis.uniCloud = { callFunction: async () => ({ result: { code: 401 } }) }
  assert.deepEqual(await initializeAccount(), profile)
  uni.login = ({ success }) => success({ code: 'sample' })
  assert.deepEqual(await initializeAccount(), profile)
  await assert.rejects(loginWithWechat(), /微信登录失败/)
  assert.deepEqual(loadAccount(), profile)
})

test('清除本机数据后，未完成的微信登录不能恢复账号', async t => {
  const store = device(t)
  uni.login = ({ success }) => success({ code: 'sample' })
  const started = Promise.withResolvers()
  const response = Promise.withResolvers()
  globalThis.uniCloud = {
    callFunction() {
      started.resolve()
      return response.promise
    }
  }
  const pending = initializeAccount()
  await started.promise
  clearLocalData()
  response.resolve({ result: { code: 0, data: { openid: 'late' } } })
  await pending
  assert.equal(store.size, 0)
})

const mobile = '13800000000'

function mockPhone(overrides = {}, profile = { code: 0, data: { userId: 'uni_example' } }) {
  const calls = []
  const methods = {}
  for (const name of ['createCaptcha', 'refreshCaptcha', 'sendSmsCode', 'loginBySms', 'logout']) {
    methods[name] = async data => {
      calls.push([name, data])
      if (overrides[name]) return overrides[name](data)
      if (name === 'loginBySms') uni.setStorageSync('uni_id_token', 'mock-session')
      return { errCode: 0, captchaBase64: 'data:image/png;base64,AA==' }
    }
  }
  const cloud = {
    importObject: name => {
      assert.equal(name, 'uni-id-co')
      return methods
    },
    callFunction: async ({ name, data }) => {
      calls.push([name, data])
      return { result: profile }
    }
  }
  return { service: phoneLoginService(cloud), calls }
}

test('图形码区分发送和登录，短信登录由云端确认身份，退出恢复本机档案', async t => {
  const store = device(t)
  const local = updateNickname('小南')
  const { service, calls } = mockPhone()
  assert.match(await service.captcha(), /^data:image/)
  await service.captcha(false, true)
  await service.send(mobile, ' ABCD ')
  await service.captcha(true)
  const profile = await service.login(mobile, '864210', 'EGHF')
  assert.deepEqual(calls, [
    ['createCaptcha', { scene: 'send-sms-code' }],
    ['refreshCaptcha', { scene: 'send-sms-code' }],
    ['sendSmsCode', { mobile, captcha: 'ABCD', scene: 'login-by-sms' }],
    ['createCaptcha', { scene: 'login-by-sms' }],
    ['loginBySms', { mobile, code: '864210', captcha: 'EGHF' }],
    ['phone-profile', {}]
  ])
  assert.equal(profile.userId, 'uni_example')
  assert.equal(profile.provider, 'phone')
  assert.ok(!JSON.stringify(loadAccount()).includes(mobile))
  assert.ok(!JSON.stringify(loadAccount()).includes('864210'))
  for (const format of ['json', 'csv']) {
    const data = exportLocalData(format)
    assert.ok(!data.includes('mock-session') && !data.includes('uni_example'))
  }
  assert.deepEqual(await service.logout(), local)
  assert.equal(store.has('uni_id_token'), false)
  assert.equal(calls.at(-1)[0], 'logout')
})

test('短信表单拦截错误格式；验证码或身份核实失败都不更新档案', async t => {
  const store = device(t)
  const local = ensureAccount()
  const { calls, service } = mockPhone({ loginBySms: () => ({ errCode: 'invalid-code' }) })
  await assert.rejects(service.send('123', 'ABCD'), /手机号/)
  await assert.rejects(service.send(mobile, ''), /图形码/)
  await assert.rejects(service.login(mobile, 'x'), /短信验证码/)
  assert.equal(calls.length, 0)
  await assert.rejects(service.login(mobile, '123456'), /登录失败/)
  assert.deepEqual(loadAccount(), local)
  const denied = mockPhone({}, { code: 401 })
  await assert.rejects(denied.service.login(mobile, '123456'), /无法确认账号/)
  assert.deepEqual(loadAccount(), local)
  assert.equal(store.has('uni_id_token'), false)
})

test('服务不可用或登录已过期也能退出本机，删除数据覆盖 SDK 新旧缓存', async t => {
  const store = device(t)
  const local = ensureAccount()
  const { service } = mockPhone({ logout: () => { throw new Error('expired') } })
  await service.login(mobile, '123456')
  assert.deepEqual(await service.logout(), local)
  for (const key of ['uni_id_token', 'uni_id_token_expired', 'uniIdToken', 'other']) {
    store.set(key, 'test-value')
  }
  assert.deepEqual(clearLocalData(), [])
  assert.deepEqual([...store.keys()], ['other'])
})

function profileCloud(enabled, check, mobileConfirmed) {
  const path = '../uniCloud-aliyun/cloudfunctions/phone-profile/index.js'
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  const users = {
    doc(uid) {
      assert.equal(uid, check.uid)
      return this
    },
    field() { return this },
    get: async () => ({ data: [{ mobile_confirmed: mobileConfirmed }] })
  }
  const exports = {}
  runInNewContext(source, {
    exports,
    process: { env: { PHONE_LOGIN_ENABLED: enabled } },
    require: name => {
      assert.equal(name, 'uni-id-common')
      return { createInstance: () => ({ checkToken: async () => check }) }
    },
    uniCloud: { database: () => ({ collection: () => users }) }
  })
  return exports.main
}

test('phone-profile 默认关闭，只返回已校验且手机已确认的 UID', async () => {
  const event = { userId: 'ignored', uniIdToken: 'mock-session' }
  const ok = { uid: 'verified', errCode: 0 }
  assert.equal((await profileCloud()(event)).code, 503)
  assert.equal((await profileCloud('true', ok, 1)({})).code, 401)
  assert.equal((await profileCloud('true', { errCode: 'invalid' }, 1)(event)).code, 401)
  assert.equal((await profileCloud('true', ok, 0)(event)).code, 403)
  const result = await profileCloud('true', ok, 1)(event)
  assert.equal(result.data.userId, 'uni_verified')
})
