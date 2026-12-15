import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { parseBillCsv, partitionBillImport } from '../src/utils/billImport.js'
import { buildBillHeatCells, groupBillsByPlace } from '../src/utils/billMap.js'

function campusData(name) {
  const url = new URL('../src/data/campus/' + name + '.json', import.meta.url)
  return JSON.parse(readFileSync(url, 'utf8'))
}

const campuses = campusData('vector-maps')
const places = Object.entries(campuses).flatMap(([campus, meta]) =>
  campusData(campus).places.map(place => ({ ...place, ...meta.positions[place.id], campus }))
)

function simulatedCsv(count) {
  const header = '交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注'
  const rows = Array.from({ length: count }, (_, i) => {
    const merchant = i % 10 < 7 ? '思源餐厅' : '校外模拟餐厅'
    return '2026-12-01 12:15:03,商户消费,' + merchant + ',午餐,支出,12.00,零钱,支付成功,W' + i + ',/,/'
  })
  return [header, ...rows].join('\n')
}

const small = parseBillCsv(simulatedCsv(600), { places })
assert.equal(small.errors.length, 0)
assert.equal(small.rows.length, 600)
assert.equal(small.rows.filter(row => row.placeId != null).length, 420)
assert.ok(small.rows.every(row => row.category === '餐饮'))
assert.ok(small.rows.every(row => row.merchant !== '校外模拟餐厅' || row.placeId == null))
assert.equal(partitionBillImport(small.rows, small.rows).fresh.length, 0)

const csv = simulatedCsv(10000)
const start = performance.now()
const parsed = parseBillCsv(csv, { places })
const { fresh } = partitionBillImport(parsed.rows)
const parseMs = performance.now() - start
assert.equal(fresh.length, 10000)

// 与真实缩放路径相同：筛选条件不变时只用已聚合的地点，不重扫账单。
const targets = places.filter(p => p.campus === 'siming' && Number.isFinite(p.x) && Number.isFinite(p.y))
const bills = fresh.map((row, id) => ({ ...row, id, placeId: targets[id % targets.length].id }))
const { groups } = groupBillsByPlace(bills, places, 'siming', campuses)
const times = []
for (let i = 0; i < 200; i++) {
  const before = performance.now()
  const cells = buildBillHeatCells(groups, 2 ** (i % 4), i % 8 < 4 ? 'count' : 'amount')
  times.push(performance.now() - before)
  assert.equal(cells.reduce((n, cell) => n + cell.count, 0), bills.length)
}
times.sort((a, b) => a - b)
process.stdout.write([
  '模拟微信：600 笔，分类 600，匹配 420，校外误配 0，重导新增 0',
  '10,000 行解析与去重：' + parseMs.toFixed(1) + ' ms',
  '格网重算（' + groups.length + ' 个地点，200 次）：P95 ' + times[189].toFixed(2) +
    ' ms，最大 ' + times.at(-1).toFixed(2) + ' ms'
].join('\n') + '\n')
