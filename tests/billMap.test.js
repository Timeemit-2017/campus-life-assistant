import test from 'node:test'
import assert from 'node:assert/strict'
import { filterMapBills, groupBillsByPlace, buildBillHeatCells, billDateRange } from '../src/utils/billMap.js'

const places = [
  { id: 1, campus: 'siming', name: '食堂', x: .41, y: .41, lat: 24.41, lng: 118.41 },
  { id: 2, campus: 'xiangan', name: '书店', x: .4, y: .4, lat: 24.4, lng: 118.4 }
]
const records = [
  { id: 'a', placeId: 1, type: 'expense', amount: .1, category: '餐饮', date: '2026-12-01' },
  { id: 'b', placeId: 1, type: 'expense', amount: .2, category: '餐饮', date: '2026-12-02' },
  { id: 'c', placeId: 1, type: 'income', amount: 100, category: '其他', date: '2026-12-02' },
  { id: 'd', placeId: 1, type: 'neutral', amount: 200, category: '其他', date: '2026-12-02' },
  { id: 'e', placeId: null, type: 'expense', amount: 20, category: '餐饮', date: '2026-12-02' },
  { id: 'f', placeId: 2, type: 'expense', amount: 30, category: '学习', date: '2026-12-02' }
]
test('消费只包含支出，地点汇总使用金额分，未定位与另一校区不混入', () => {
  const result = groupBillsByPlace(filterMapBills(records), places, 'siming')
  assert.equal(result.unlocated, 1)
  assert.equal(result.groups.length, 1)
  assert.equal(result.groups[0].amount, .3)
  assert.equal(result.groups[0].count, 2)
  assert.deepEqual(result.groups[0].records.map(r => r.id), ['b', 'a'])
})
test('时间和分类边界包含当天，收入与中性可单独查看', () => {
  assert.deepEqual(filterMapBills(records, { start: '2026-12-02', end: '2026-12-02', category: '餐饮' }).map(r => r.id), ['b', 'e'])
  assert.deepEqual(filterMapBills(records, { type: 'neutral' }).map(r => r.id), ['d'])
})
test('格网缩放改变粒度，保留金额、笔数与下钻ID', () => {
  const groups = groupBillsByPlace(filterMapBills(records), places, 'siming').groups
  const coarse = buildBillHeatCells(groups, 1)
  const fine = buildBillHeatCells(groups, 4, 'count')
  assert.equal(coarse[0].amount, .3)
  assert.equal(fine[0].count, 2)
  assert.deepEqual(fine[0].recordIds, ['b', 'a'])
  assert.ok(coarse[0].size > fine[0].size)
  assert.equal(fine[0].intensity, 1)
})
test('仅有图示坐标的地点仍参与热力聚合，总额与地点气泡一致', () => {
  const groups = groupBillsByPlace(filterMapBills(records), places.map(({ lat, lng, ...place }) => place), 'siming').groups
  const cells = buildBillHeatCells(groups)
  assert.equal(cells[0].amount, groups[0].amount)
  assert.equal(cells[0].count, groups[0].count)
  assert.ok(groups[0].x >= cells[0].x && groups[0].x < cells[0].x + cells[0].size)
})
test('本周和本月范围跨年与闰年正确', () => {
  assert.deepEqual(billDateRange('week', '2027-01-01'), { start: '2026-12-28', end: '2027-01-03' })
  assert.deepEqual(billDateRange('month', '2028-02-10'), { start: '2028-02-01', end: '2028-02-29' })
})

test('本学期从课表设定的开学日算至今天', () => {
  assert.deepEqual(billDateRange('term', '2027-01-02', '2026-09-07'), {
    start: '2026-09-07', end: '2027-01-02'
  })
})

test('旧版 POI、新版选点快照和自由坐标共享图层，跨校区不算未定位', () => {
  const spot = { campus: 'siming', name: '地图选点', lat: 24.75, lng: 118.5 }
  const campuses = { siming: { bounds: { north: 25, south: 24, east: 119, west: 118 } } }
  const rows = [
    records[0], records[5],
    { ...records[1], placeId: undefined, place: { placeId: 1 } },
    { ...records[4], id: 'old', place: spot },
    { ...records[4], id: 'new', place: { ...spot, x: 0.5, y: 0.25 } },
    records[4]
  ]
  const result = groupBillsByPlace(rows, places, 'siming', campuses)
  assert.deepEqual(result.unlocatedIds, ['e'])
  assert.equal(result.groups[0].amount, 0.3)
  assert.equal(result.groups[1].amount, 40)
  assert.equal(result.groups[1].freePoint, true)
  assert.deepEqual(result.groups[1].records.map((row) => row.id), ['old', 'new'])
})

test('缩放不读取明细，下钻时才提取账单 ID', () => {
  let reads = 0
  const group = { ...places[0], cents: 300, count: 1, get records() {
    reads++
    return [{ id: 'sale' }]
  } }
  const [cell] = buildBillHeatCells([group], 4)
  assert.equal(reads, 0)
  assert.deepEqual(cell.recordIds, ['sale'])
  assert.equal(reads, 1)
})
