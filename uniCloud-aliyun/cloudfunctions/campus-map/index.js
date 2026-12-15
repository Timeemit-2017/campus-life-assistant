'use strict'

const services = {
  walk: 'direction/walking',
  bike: 'direction/bicycling',
  search: 'place/text'
}

async function signedIn({ code, uniIdToken }) {
  if (!code && !uniIdToken) return false
  const request = code
    ? { name: 'user-login', data: { code } }
    : { name: 'phone-profile', data: { uniIdToken } }
  const { result } = await uniCloud.callFunction(request)
  return result?.code === 0 && Boolean(code ? result.data?.openid : result.data?.userId)
}

function coordinate(point) {
  const { lat, lng } = point || {}
  if (![lat, lng].every(Number.isFinite)) return null
  if (lat < 24 || lat > 25 || lng < 117.8 || lng > 118.6) return null
  return lng.toFixed(6) + ',' + lat.toFixed(6)
}

function parameters({ action, keyword, origin, destination }) {
  if (action === 'search') {
    if (typeof keyword !== 'string' || keyword.trim().length < 2 || keyword.length > 32) return null
    return { keywords: keyword.trim(), region: '厦门市', city_limit: true, page_size: 8 }
  }
  const start = coordinate(origin)
  const end = coordinate(destination)
  if (!start || !end) return null
  return { origin: start, destination: end, show_fields: 'cost,polyline' }
}

exports.main = async (event) => {
  const key = process.env.AMAP_WEB_KEY
  if (!key) return { code: 503, message: '在线地图未配置' }
  const action = event?.action
  if (!Object.prototype.hasOwnProperty.call(services, action)) return { code: 400, message: '无效的地图操作' }
  const params = parameters(event)
  if (!params) return { code: 400, message: '请核对地点或起终点坐标' }
  try {
    if (!await signedIn(event)) return { code: 401, message: '请先登录后再查询' }
    const { data } = await uniCloud.httpclient.request('https://restapi.amap.com/v5/' + services[action], {
      method: 'GET', data: { ...params, key }, dataType: 'json', timeout: 6000
    })
    if (data?.status !== '1') return { code: 502, message: '地图查询失败，请稍后重试' }
    if (action === 'search') {
      const places = (data.pois || []).map(({ name, location }) => ({ name, location }))
      return { code: 0, data: places }
    }
    const path = data.route?.paths?.[0]
    if (!path?.steps?.length) return { code: 404, message: '未找到在线路线' }
    const lines = path.steps.map(step => step.polyline)
    return { code: 0, data: { meters: Number(path.distance), seconds: Number(path.cost?.duration), lines } }
  } catch {
    return { code: 503, message: '地图服务暂不可用，请稍后重试' }
  }
}
