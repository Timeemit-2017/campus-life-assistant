import pinyin from './placePinyin.js'

function matchesPinyin(place, query) {
  if (!/^[a-z][a-z0-9]*$/.test(query)) return false
  return [place.name, ...(place.aliases || [])].some(name => {
    const letters = [...String(name).toLowerCase()].map(ch => pinyin[ch] || ch)
    return letters.join('').startsWith(query) || letters.map(part => part[0]).join('').startsWith(query)
  })
}

export function normalizePlaceQuery(value) {
  const digits = { 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 两: 2 }
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s·、（）()]/g, '')
    .replace(/[零一二三四五六七八九十两]+/g, (text) => {
      if (text.includes('十')) {
        const [a, b] = text.split('十')
        return String((a ? digits[a] : 1) * 10 + (b ? digits[b] : 0))
      }
      return text
        .split('')
        .map((char) => digits[char])
        .join('')
    })
    .replace(/(^|\D)0+(\d+)/g, '$1$2')
    .replace(/(\d+)(?:号楼|号|栋|楼|宿舍)/g, '$1')
}

export function searchPlaces(places, keyword) {
  const query = normalizePlaceQuery(keyword)
  if (!query) return places
  const rank = (place) => {
    const names = [place.name, ...(place.aliases || [])].map(normalizePlaceQuery)
    return Math.min(
      ...names.map((name) =>
        name === query ? 0 : name.startsWith(query) ? 1 : name.includes(query) ? 2 : 3
      )
    )
  }
  return places
    .filter((place) =>
      normalizePlaceQuery(
        `${place.name} ${(place.aliases || []).join(' ')} ${place.desc || ''} ${place.cat} ${place.zone}`
      ).includes(query) || matchesPinyin(place, query)
    )
    .sort((a, b) => rank(a) - rank(b))
}

// Image coordinates are fixed in the sourced campus plan, independent of filtering.
export function projectPlaces(places) {
  return places.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)).map((p) => ({ ...p }))
}

export function hasMapCoordinates(place) {
  return (
    place?.status !== 'unverified-source' &&
    Number.isFinite(place?.lat) &&
    Number.isFinite(place?.lng)
  )
}

/** 直线距离 + 步行时间粗估（75 米/分钟，路径系数 1.15）。 */
export function walkingEstimate(from, to) {
  const fromLat = Number(from?.lat ?? from?.latitude)
  const fromLng = Number(from?.lng ?? from?.longitude)
  const toLat = Number(to?.lat)
  const toLng = Number(to?.lng)
  if (![fromLat, fromLng, toLat, toLng].every(Number.isFinite)) return null
  const rad = Math.PI / 180
  const dLat = (toLat - fromLat) * rad
  const dLng = (toLng - fromLng) * rad
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(fromLat * rad) * Math.cos(toLat * rad) * Math.sin(dLng / 2) ** 2
  const meters = Math.round(6371000 * 2 * Math.asin(Math.sqrt(a)) * 1.15)
  return {
    meters,
    minutes: Math.max(1, Math.round(meters / 75))
  }
}

export function mapRouteUrl(place, origin = null, mode = 'walk') {
  if (!hasMapCoordinates(place))
    return `https://uri.amap.com/search?keyword=${encodeURIComponent(`厦门大学${place.campus === 'xiangan' ? '翔安校区' : '思明校区'} ${place.name}`)}&city=厦门&src=campus-life-assistant&callnative=0`
  const from = hasMapCoordinates(origin)
    ? `&from=${origin.lng},${origin.lat},${encodeURIComponent(origin.name || '我的位置')}`
    : ''
  return `https://uri.amap.com/navigation?to=${place.lng},${place.lat},${encodeURIComponent(`厦门大学·${place.name}`)}${from}&mode=${mode === 'bike' ? 'ride' : 'walk'}&src=campus-life-assistant&callnative=0`
}

/**
 * 统一的地点导航入口：H5 打开高德路线页，小程序/App 调系统地图。
 * 日程卡、地点详情都可复用，避免两套导航行为不一致。
 */
export function openPlaceNavigation(place, origin = null, mode = 'walk') {
  if (!place) return false
  // #ifdef H5
  if (typeof window !== 'undefined') {
    window.open(mapRouteUrl(place, origin, mode), '_blank', 'noopener')
    return true
  }
  // #endif
  if (!hasMapCoordinates(place)) {
    uni.setClipboardData({
      data: `厦门大学${place.campus === 'xiangan' ? '翔安校区' : '思明校区'} ${place.name}`,
      fail: () => uni.showToast({ title: '复制地点失败，请重试', icon: 'none' })
    })
    return false
  }
  uni.openLocation({
    latitude: place.lat,
    longitude: place.lng,
    name: `厦门大学·${place.name}`,
    address: place.zone || '厦门大学',
    fail: () => uni.showToast({ title: '地图打开失败，请检查定位权限', icon: 'none' })
  })
  return true
}

// Browser geolocation returns WGS84; the campus dataset and native map use GCJ02.
export function wgs84ToGcj02(lat, lng) {
  if (lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271) return { lat, lng }
  const x = lng - 105
  const y = lat - 35
  const pi = Math.PI
  const waves = (value) => ((20 * Math.sin(6 * value * pi) + 20 * Math.sin(2 * value * pi)) * 2) / 3
  let dLat =
    -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x)) + waves(x)
  dLat += ((20 * Math.sin(y * pi) + 40 * Math.sin((y / 3) * pi)) * 2) / 3
  dLat += ((160 * Math.sin((y / 12) * pi) + 320 * Math.sin((y * pi) / 30)) * 2) / 3
  let dLng = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x)) + waves(x)
  dLng += ((20 * Math.sin(x * pi) + 40 * Math.sin((x / 3) * pi)) * 2) / 3
  dLng += ((150 * Math.sin((x / 12) * pi) + 300 * Math.sin((x / 30) * pi)) * 2) / 3
  const rad = (lat / 180) * pi
  const magic = 1 - 0.006693421622965943 * Math.sin(rad) ** 2
  const root = Math.sqrt(magic)
  return {
    lat: lat + (dLat * 180) / (((6378245 * (1 - 0.006693421622965943)) / (magic * root)) * pi),
    lng: lng + (dLng * 180) / ((6378245 / root) * Math.cos(rad) * pi)
  }
}

const METERS_PER_DEGREE = 111195
const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value)

function mapWidthMeters({ west, east, north, south }) {
  return (east - west) * METERS_PER_DEGREE * Math.cos(((north + south) * Math.PI) / 360)
}

// 取不超过 90 像素的整刻度，使用校区中纬度估算东西向距离。
export function distanceScale(bounds, sheetWidth) {
  const metersPerPixel = mapWidthMeters(bounds) / sheetWidth
  const limit = metersPerPixel * 90
  const unit = 10 ** Math.floor(Math.log10(limit))
  const meters = [5, 2, 1].find(n => n * unit <= limit) * unit
  return { meters, pixels: Math.round(meters / metersPerPixel) }
}

// Vector maps and place coordinates share GCJ-02. No image calibration is needed.
export function locationOnVectorMap(position, bounds) {
  if (!position || !bounds || !Number.isFinite(position.lat) || !Number.isFinite(position.lng))
    return null
  const { west, east, north, south } = bounds
  if (position.lng < west || position.lng > east || position.lat < south || position.lat > north)
    return null
  const widthMeters = mapWidthMeters(bounds)
  const heightMeters = (north - south) * METERS_PER_DEGREE
  if (widthMeters <= 0 || heightMeters <= 0) return null
  const accuracy =
    Number.isFinite(position.accuracy) && position.accuracy >= 0 ? position.accuracy : null
  return {
    x: (position.lng - west) / (east - west),
    y: (north - position.lat) / (north - south),
    accuracyX: accuracy === null ? null : accuracy / widthMeters,
    accuracyY: accuracy === null ? null : accuracy / heightMeters,
    heading: position.heading,
    approximate: false
  }
}

export function normalizeLocation(raw, coordinateSystem = 'WGS84') {
  const coords = raw?.coords || raw
  const lat = coords?.latitude
  const lng = coords?.longitude
  if (!isFiniteNumber(lat) || !isFiniteNumber(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
    return null
  const point = coordinateSystem === 'GCJ02' ? { lat, lng } : wgs84ToGcj02(lat, lng)
  return {
    ...point,
    accuracy: isFiniteNumber(coords.accuracy) && coords.accuracy >= 0 ? coords.accuracy : null,
    heading: isFiniteNumber(coords.heading) && coords.heading >= 0 ? coords.heading % 360 : null,
    speed: isFiniteNumber(coords.speed) && coords.speed >= 0 ? coords.speed : null,
    timestamp: isFiniteNumber(raw?.timestamp) ? raw.timestamp : Date.now()
  }
}

export function locationErrorMessage(error) {
  const message = String(error?.errMsg || error?.message || '')
  if (error?.code === 1 || /denied|auth deny|authorize|permission/i.test(message))
    return '定位权限未开启，请在设置中允许位置访问后重试。'
  if (error?.code === 3 || /timeout|time out/i.test(message))
    return '定位超时，请移到信号较好的位置后重试。'
  return '暂时无法获取位置，请检查系统定位与网络后重试。'
}

/**
 * 在归一化图坐标里找离点击点最近的地点。
 * maxDistance 是图上比例：0.035 ≈ 2400px 底图的 84px，超过即视为"空地"。
 * 注意：places 必须是当前校区的地点集，跨校区坐标不通用。
 */
export function nearestPlace(places = [], nx, ny, maxDistance = 0.035) {
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) return null
  let best = null
  let bestDistance = Infinity
  for (const place of places) {
    if (!Number.isFinite(place?.x) || !Number.isFinite(place?.y)) continue
    const distance = Math.hypot(place.x - nx, place.y - ny)
    if (distance < bestDistance) {
      bestDistance = distance
      best = place
    }
  }
  if (!best || bestDistance > maxDistance) return null
  return { place: best, distance: bestDistance }
}

/** 归一化图坐标 → 经纬度（locationOnVectorMap 的逆运算）。 */
export function vectorMapToLatLng(point, bounds) {
  if (!point || !bounds) return null
  const { west, east, north, south } = bounds
  if (![west, east, north, south].every((value) => Number.isFinite(value))) return null
  return {
    lat: north - point.ny * (north - south),
    lng: west + point.nx * (east - west)
  }
}

