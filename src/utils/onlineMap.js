import { loadAccount, wechatLoginCode } from './account.js'
import { hasMapCoordinates, locationOnVectorMap, walkingEstimate } from './map.js'

export const onlineMapEnabled = import.meta.env?.VITE_ONLINE_MAP === 'true'

async function query(data) {
  if (!onlineMapEnabled || typeof uniCloud === 'undefined') throw new Error('在线地图未配置')
  const account = loadAccount()
  if (account?.provider === 'wechat') data.code = await wechatLoginCode()
  else if (account?.provider !== 'phone') throw new Error('请先在日程设置中登录')
  let response
  try {
    response = await uniCloud.callFunction({ name: 'campus-map', data })
  } catch {
    throw new Error('在线查询失败，请稍后再试')
  }
  const result = response?.result ?? response
  if (result?.code !== 0) throw new Error(result?.message || '地图服务不可用')
  return result.data
}

function parseLocation(value) {
  const [lng, lat] = String(value).split(',').map(Number)
  return { lng, lat }
}

export function projectRoute(data, bounds, origin, destination) {
  const line = data.lines.flatMap(part => String(part).split(';').map(parseLocation))
  const points = [origin, ...line, destination].map(point => locationOnVectorMap(point, bounds))
  if (!line.length || !points.every(Boolean)) throw new Error('路线超出校园底图，请使用外部导航')
  if (!(data.meters > 0 && data.seconds > 0)) throw new Error('未取得有效路线')
  return { points, meters: data.meters, minutes: Math.ceil(data.seconds / 60), online: true }
}

export async function onlineRoute(origin, destination, mode, bounds) {
  const coords = ({ lat, lng }) => ({ lat, lng })
  const data = await query({ action: mode, origin: coords(origin), destination: coords(destination) })
  return projectRoute(data, bounds, origin, destination)
}

// 仅建议附近有坐标的校园地点，不能把商户地址当作楼栋的校准坐标。
export function matchCampusPlaces(results, places) {
  const matches = new Map()
  for (const result of results) {
    const point = parseLocation(result.location)
    let nearest
    let distance = 100
    for (const place of places) {
      if (!hasMapCoordinates(place)) continue
      const meters = walkingEstimate(point, place)?.meters / 1.15
      if (meters < distance) {
        nearest = place
        distance = meters
      }
    }
    if (nearest && !matches.has(nearest.id)) {
      matches.set(nearest.id, { id: nearest.id, name: nearest.name, source: result.name })
    }
  }
  return [...matches.values()]
}

export async function onlinePlaces(keyword, places) {
  const results = await query({ action: 'search', keyword: keyword.trim() })
  return matchCampusPlaces(results, places)
}
