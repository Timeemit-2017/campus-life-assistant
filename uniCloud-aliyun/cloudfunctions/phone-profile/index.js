'use strict'

exports.main = async (event, context) => {
  if (process.env.PHONE_LOGIN_ENABLED !== 'true') return { code: 503, message: '短信登录未启用' }
  if (!event?.uniIdToken) return { code: 401, message: '请先登录' }
  const uniId = require('uni-id-common').createInstance({ context })
  const result = await uniId.checkToken(event.uniIdToken)
  if (result.code || result.errCode || !result.uid) return { code: 401, message: '登录已失效' }
  const users = uniCloud.database().collection('uni-id-users')
  const { data } = await users.doc(result.uid).field({ mobile_confirmed: true }).get()
  if (data?.[0]?.mobile_confirmed !== 1) return { code: 403, message: '账号尚未验证手机' }
  return { code: 0, data: { userId: 'uni_' + result.uid } }
}
