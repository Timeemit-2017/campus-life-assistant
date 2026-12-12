'use strict'

const db = uniCloud.database()
const USERS = 'users'

exports.main = async (event) => {
  const code = event && event.code
  if (!code || typeof code !== 'string') {
    return { code: 400, message: '缺少微信登录 code' }
  }
  const appid = process.env.WX_APPID || ''
  const secret = process.env.WX_SECRET || ''
  if (!appid || !secret) {
    return { code: 500, message: '云函数未配置 WX_APPID / WX_SECRET' }
  }
  const response = await uniCloud.httpclient.request(
    'https://api.weixin.qq.com/sns/jscode2session',
    {
      method: 'GET',
      data: {
        appid,
        secret,
        js_code: code,
        grant_type: 'authorization_code'
      },
      dataType: 'json',
      timeout: 8000
    }
  )
  const data = response.data || {}
  if (!data.openid) {
    return {
      code: 401,
      message: data.errmsg || '微信登录失败',
      errcode: data.errcode || null
    }
  }
  const now = Date.now()
  const collection = db.collection(USERS)
  const existing = await collection.where({ openid: data.openid }).limit(1).get()
  if (existing.data && existing.data.length) {
    await collection.doc(existing.data[0]._id).update({ lastLoginAt: now })
  } else {
    await collection.add({
      openid: data.openid,
      unionid: data.unionid || '',
      createdAt: now,
      lastLoginAt: now
    })
  }
  return { code: 0, data: { openid: data.openid } }
}
