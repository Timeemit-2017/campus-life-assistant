import { newestBillFirst } from './ledger.js'
import { locationOnVectorMap } from './map.js'
import { addDays, dateKey, startOfWeek } from './xmuSchedule.js'

export function filterMapBills(records, filters = {}) {
  const { start, end, category = '全部分类', type = 'expense' } = filters
  return records.filter((record) => {
    const amount = Number(record?.amount)
    if (!Number.isFinite(amount) || amount <= 0 || typeof record.date !== 'string') return false
    if (start && record.date < start) return false
    if (end && record.date > end) return false
    if (category !== '全部分类' && record.category !== category) return false
    return type === 'all' || record.type === type
  })
}

function onPlan(place) {
  return [place?.x, place?.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
}

// 优先使用校准过的 POI 图示坐标。自由选点兼容早期只保存经纬度的快照。
export function billPlace(record, lookup, campuses) {
  const snapshot = record.place
  const poi = lookup.get(record.placeId ?? snapshot?.placeId)
  if (onPlan(poi)) return poi
  if (!snapshot?.campus) return null
  const point = onPlan(snapshot)
    ? snapshot
    : locationOnVectorMap(snapshot, campuses?.[snapshot.campus]?.bounds)
  if (!onPlan(point)) return null
  const { x, y } = point
  return {
    ...snapshot, x, y,
    name: snapshot.name || '地图选点',
    id: `point:${snapshot.campus}:${x.toFixed(6)}:${y.toFixed(6)}`,
    freePoint: true
  }
}

export function groupBillsByPlace(records, places, campus, campuses) {
  const lookup = new Map(places.map((place) => [place.id, place]))
  const groups = new Map()
  const unlocatedIds = []
  for (const record of records) {
    const place = billPlace(record, lookup, campuses)
    if (!place) {
      unlocatedIds.push(record.id)
      continue
    }
    if (place.campus !== campus) continue
    if (!groups.has(place.id)) {
      groups.set(place.id, { ...place, records: [], cents: 0, categories: Object.create(null) })
    }
    const group = groups.get(place.id)
    const cents = Math.round(Number(record.amount) * 100)
    group.records.push(record)
    group.cents += cents
    group.categories[record.category] = (group.categories[record.category] || 0) + cents
  }

  for (const group of groups.values()) {
    group.records.sort(newestBillFirst)
    group.amount = group.cents / 100
    group.count = group.records.length
    group.billCategory = Object.keys(group.categories)
      .sort((a, b) => group.categories[b] - group.categories[a])[0]
  }
  return { unlocated: unlocatedIds.length, unlocatedIds, groups: [...groups.values()] }
}

export function buildBillHeatCells(groups, zoom = 1, metric = 'amount') {
  const level = Math.floor(Math.log2(Math.max(1, zoom)))
  const divisions = Math.min(96, 12 * 2 ** level)
  const cells = new Map()
  for (const group of groups) {
    if (!onPlan(group)) continue
    const col = Math.min(divisions - 1, Math.floor(group.x * divisions))
    const row = Math.min(divisions - 1, Math.floor(group.y * divisions))
    const id = `${divisions}:${col}:${row}`
    if (!cells.has(id)) {
      cells.set(id, {
        id, x: col / divisions, y: row / divisions, size: 1 / divisions,
        cents: 0, count: 0, places: []
      })
    }
    const cell = cells.get(id)
    cell.cents += group.cents
    cell.count += group.count
    cell.places.push(group)
  }
  const result = [...cells.values()]
  const weight = (cell) => metric === 'count' ? cell.count : cell.cents
  const maximum = Math.max(1, ...result.map(weight))
  return result.map(({ places, ...cell }) => {
    const intensity = weight(cell) / maximum
    return {
      ...cell,
      amount: cell.cents / 100,
      intensity,
      color: `hsl(${Math.round(120 * (1 - intensity))}, 72%, 48%)`,
      placeIds: places.map((place) => place.id),
      names: places.map((place) => place.name),
      // 缩放只处理地点汇总，下钻时才取出匹配的账单。
      get recordIds() {
        return places.flatMap((place) => place.records.map((record) => record.id))
      }
    }
  })
}

export function billDateRange(preset, today, termStart) {
  if (preset === 'all') return { start: '', end: '' }
  if (preset === 'week') {
    const start = startOfWeek(today)
    return { start, end: addDays(start, 6) }
  }
  if (preset === 'term' && termStart) {
    return { start: termStart, end: today }
  }
  const [year, month] = today.split('-').map(Number)
  return { start: `${today.slice(0, 7)}-01`, end: dateKey(new Date(year, month, 0)) }
}
