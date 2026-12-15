import test from 'node:test'
import assert from 'node:assert/strict'
import * as XLSX from 'xlsx'
import { columns, readExcel, stageRows, reviewBundle } from '../scripts/poi/review.mjs'

const vectors = {
  siming: { positions: { 7: { x: 0.2, y: 0.51, displayAnchor: { footprintId: 'A' } } },
    bounds: { west: 118.09, east: 118.11, south: 24.43, north: 24.45 } },
  xiangan: { positions: {}, bounds: { west: 118.3, east: 118.32, south: 24.6, north: 24.62 } }
}
const existing = [{ campus: 'siming', place: { id: 7, name: '餐厅', lng: 118.099, lat: 24.436 } }]
const row = ['思明校区', 990001, '模拟打印点', '服务', '模拟片区', '打印点、文印室', 118.1, 24.44, '一楼', '08:00', '模拟数据']

function excel(data) {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(data), '校园地点')
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' })
}

test('Excel 新点保留别名、来源和导航坐标，校准旧点仅生成差异', () => {
  const rows = readExcel(XLSX, excel([columns, row]))
  const { entries, errors } = stageRows(rows, existing, vectors)
  assert.deepEqual(errors, [])
  assert.deepEqual(entries[0].place.aliases, ['打印点', '文印室'])
  const bundle = reviewBundle([...existing, ...entries], new Map([[7, { x: 0.9, y: 0.5 }]]), vectors)
  assert.equal(bundle.status, 'pending-review')
  assert.equal(bundle.changes[0].place, undefined)
  assert.deepEqual(bundle.changes[0].previousPosition, { x: 0.2, y: 0.51 })
  assert.deepEqual(bundle.changes[1].position, { x: 0.5, y: 0.5 })
  assert.equal(bundle.changes[1].place.sourceNote, '模拟数据')
  assert.equal(vectors.siming.positions[7].displayAnchor.footprintId, 'A')
  assert.equal(existing[0].place.lng, 118.099)
})

test('跨校区重号、越界坐标和同校名称冲突提供表格行号', () => {
  const rows = [row, ['翔安', 7, ...row.slice(2)], ['思明', 990002, ...row.slice(2)]]
  const { errors } = stageRows(rows, existing, vectors)
  assert.match(errors[0], /第 3 行.*编号已存在.*超出校区/)
  assert.match(errors[1], /第 4 行.*名称重复/)
  assert.throws(() => readExcel(XLSX, excel([['错误表头'], row])), /模板/)
})

test('新增地点未给经纬度时必须手工打点，不能由图示点推断 GPS', () => {
  const { entries } = stageRows([row.map((value, index) => [6, 7].includes(index) ? '' : value)], existing, vectors)
  assert.throws(() => reviewBundle(entries, new Map(), vectors), /校准/)
  const point = new Map([[990001, { x: 0.4, y: 0.45 }]])
  const { changes } = reviewBundle(entries, point, vectors)
  assert.equal(changes[0].place.lat, undefined)
  assert.equal(changes[0].position.x, 0.4)
})
