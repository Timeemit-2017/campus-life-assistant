import siming from '../data/campus/siming.json'
import xiangan from '../data/campus/xiangan.json'
import vectorMaps from '../data/campus/vector-maps.json'

export const CAMPUS_META = {
  siming: {
    name: '思明校区',
    lat: 24.437,
    lng: 118.0976,
    scale: 16,
    image: '/static/maps/siming.svg',
    bounds: vectorMaps.siming.bounds,
    source: {
      ...siming.source,
      title: vectorMaps.siming.source.title,
      date: vectorMaps.siming.source.snapshot,
      width: vectorMaps.siming.width,
      height: vectorMaps.siming.height
    },
    coverage: siming.coverage
  },
  xiangan: {
    name: '翔安校区',
    lat: 24.61,
    lng: 118.309,
    scale: 16,
    image: '/static/maps/xiangan.svg',
    bounds: vectorMaps.xiangan.bounds,
    source: {
      ...xiangan.source,
      title: vectorMaps.xiangan.source.title,
      date: vectorMaps.xiangan.source.snapshot,
      width: vectorMaps.xiangan.width,
      height: vectorMaps.xiangan.height
    },
    coverage: xiangan.coverage
  }
}
export const PLACE_CATEGORIES = [
  '全部',
  '收藏',
  '教学',
  '科研',
  '宿舍',
  '食堂',
  '校门',
  '运动',
  '服务',
  '地标',
  '交通'
]
const featured = [
  '思明校区图书馆',
  '德旺图书馆',
  '芙蓉湖',
  '颂恩楼（嘉庚三）',
  '大南校门',
  '群贤校门',
  '芙蓉餐厅',
  '竞丰餐厅'
]
export const XMU_PLACES = [siming, xiangan]
  .flatMap((data) =>
    data.places.map((place) => ({
      ...place,
      ...vectorMaps[data.campus].positions[place.id],
      campus: data.campus,
      desc: place.notes || `${place.zone} · ${place.cat}`
    }))
  )
  .sort((a, b) => {
    const rank = (p) =>
      featured.includes(p.name) ? featured.indexOf(p.name) - 100 : PLACE_CATEGORIES.indexOf(p.cat)
    return rank(a) - rank(b) || a.name.localeCompare(b.name, 'zh-CN', { numeric: true })
  })

const PLACE_INDEX = new Map(XMU_PLACES.map((place) => [place.id, place]))

export function findPlaceById(id) {
  if (id === null || id === undefined) return null
  return PLACE_INDEX.get(Number(id)) || PLACE_INDEX.get(id) || null
}

// Expand the old grouped destinations once; individual favorites keep their meaning.
export function migrateMapFavorites(ids) {
  if (!Array.isArray(ids)) return []
  const groups = {
    6: ['群贤一', '群贤二', '同安一', '同安二', '集美一', '集美二', '映雪一'],
    7: ['芙蓉餐厅', '芙蓉隧道'],
    11: ['建南大会堂', '上弦场'],
    21: ['翔安校区南门'],
    22: ['德旺图书馆'],
    23: ['坤銮楼', '学武楼', '文宣楼'],
    24: ['一期综合楼', '学生活动中心'],
    25: ['竞丰餐厅'],
    26: ['丰庭餐厅'],
    27: ['爱秋体育馆', '一期操场', '二期操场'],
    28: ['新工科大楼', '航空航天学院'],
    29: ['希平楼', '金泉楼', '庄瑾楼']
  }
  return [
    ...new Set(
      ids.flatMap((id) => {
        if (!groups[id]) return XMU_PLACES.some((p) => p.id === id) ? [id] : []
        const campus = id >= 21 ? 'xiangan' : 'siming'
        return XMU_PLACES.filter(
          (p) =>
            p.campus === campus &&
            groups[id].some((name) => p.name.includes(name) || p.aliases?.includes(name))
        ).map((p) => p.id)
      })
    )
  ]
}
export function calcDistanceText(lat1, lng1, lat2, lng2) {
  const rad = (d) => (d * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLng = rad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2
  const meters = Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`
}
