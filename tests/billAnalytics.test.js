import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { useLedger } from '../src/composables/useLedger.js'
import { parseBillCsv, partitionBillImport } from '../src/utils/billImport.js'
import { categorySlices, merchantRanking, spendingTrend, monthComparison, campusSpending } from '../src/utils/billAnalytics.js'
import { correctedBill, parseBillScreenshot } from '../src/utils/billScreenshot.js'
import { screenshotRows } from '../src/utils/localOcr.js'
import { budgetCrossings, summarizeMonth, getBillCategories, saveExpenseCategory, loadLedgerRecords, getMonthStr } from '../src/utils/ledger.js'

function mockStorage() {
  const store = new Map()
  const messages = []
  globalThis.uni = {
    getStorageSync: key => store.get(key),
    setStorageSync: (key, value) => store.set(key, value),
    showToast({ title }) { messages.push(title) },
    vibrateShort() {}
  }
  return messages
}

const base = { date: '2026-12-01', type: 'expense', category: '餐饮', amount: 10, merchant: '餐厅', placeId: 1 }
const header = '交易时间,交易对方,收/支,金额(元),订单号,支付方式,商品'

test('600 行合成微信账单按已知标签核对解析率、分类和 POI，二次确认新增 0 笔', async t => {
  const messages = mockStorage()
  const places = ['siming', 'xiangan'].flatMap(campus => {
    const path = new URL('../src/data/campus/' + campus + '.json', import.meta.url)
    return JSON.parse(readFileSync(path, 'utf8')).places
  })
  const examples = [
    ['厦门大学芙蓉餐厅窗口', 7, '餐饮'], ['勤业餐厅', 8, '餐饮'], ['南光餐厅', 9, '餐饮'],
    ['海滨餐厅', 388625, '餐饮'], ['竞丰食堂', 2045, '餐饮'], ['丰庭餐厅', 2046, '餐饮'],
    ['思源食堂', 2047, '餐饮'], ['校外便利店', null, '购物'], ['校外公交', null, '交通'],
    ['校外书店', null, '学习']
  ]
  const labels = Array.from({ length: 600 }, (_, index) => {
    const [merchant, placeId, category] = examples[index % examples.length]
    const amount = (150 + index * 7) / 100
    const date = getMonthStr() + '-' + String(index % 28 + 1).padStart(2, '0')
    return { date, merchant, amount, category, placeId, sourceOrderId: '00' + index }
  })
  const lines = labels.map(row => [row.date + ' 12:34:56', row.merchant, '支出', row.amount.toFixed(2), row.sourceOrderId, '零钱', '/'].join(','))
  const { rows, errors } = parseBillCsv(['微信支付账单明细', header, ...lines].join('\r\n'), { places })
  assert.deepEqual(errors, [])
  assert.equal(rows.length, labels.length)
  for (const [i, row] of rows.entries()) {
    for (const key of Object.keys(labels[i])) assert.equal(row[key], labels[i][key])
    assert.equal(row.time, '12:34')
    assert.equal(row.type, 'expense')
  }
  const located = rows.filter(row => row.placeId != null).length
  assert.equal(located, 420)
  const ledger = useLedger()
  assert.deepEqual(ledger.importRecords(rows), { added: 600, duplicates: 0 })
  assert.deepEqual(ledger.importRecords(rows), { added: 0, duplicates: 600 })
  assert.equal(loadLedgerRecords().length, 600)
  await new Promise(resolve => setTimeout(resolve, 400))
  assert.match(messages.at(-1), /预算提醒.*100%/)
  t.diagnostic('模拟解析 ' + rows.length + '/600，分类正确 600/600，匹配校园 POI ' + located + '/600，误配 0')
})

test('截图识别结果按阅读顺序还原；异常行可修正，改后撞单仍跳过', () => {
  const text = screenshotRows([
    { x: 340, y: 15, height: 30, text: '支出18．50' },
    { x: 10, y: 14, height: 25, text: '2026一12一0212：30' },
    { x: 200, y: 12, height: 30, text: '芙蓉餐厅' }
  ])
  const parsed = parseBillScreenshot(text + '\n2026-12-03 08:00 学院 +150.00\n2026-12-01 12:01 餐厅 支出')
  assert.equal(parsed.rows[0].amount, 18.5)
  assert.equal(parsed.rows[0].merchant, '芙蓉餐厅')
  assert.equal(parsed.rows[0].date, '2026-12-02')
  assert.equal(parsed.rows[1].type, 'income')
  assert.equal(parsed.errors[0].line, 3)
  const draft = parsed.errors[0].draft
  assert.throws(() => correctedBill(draft), /金额/)
  const repaired = correctedBill({ ...draft, amount: '3.20' })
  assert.equal(repaired.amount, 3.2)
  const collision = correctedBill({ ...repaired, ...parsed.rows[0], importKey: repaired.importKey })
  assert.equal(partitionBillImport([collision], parsed.rows).fresh.length, 0)
})

test('跨月明细、月度分析、周起止、收入排除和同比环比', () => {
  mockStorage()
  const records = [base, { ...base, amount: 20, date: '2026-11-30' }, { ...base, amount: 5, date: '2025-12-02' }, { ...base, type: 'income' }]
  const ledger = useLedger()
  ledger.records.value = records
  ledger.currentMonth.value = '2026-12'
  Object.assign(ledger.dateRange, { start: '2026-11-30', end: '2026-12-01' })
  assert.equal(ledger.filteredList.value.length, 3)
  assert.equal(ledger.summary.value.expense, '10.00')
  assert.equal(spendingTrend(records, '2026-12', 'week')[0].end, '2026-12-06')
  assert.equal(spendingTrend(records, '2026-12', 'day').length, 31)
  assert.equal(spendingTrend(records, '2026-12', 'month').at(-2).end, '2026-11-30')
  assert.deepEqual(monthComparison(records, '2026-12'), { lastMonth: '-50.0%', lastYear: '+100.0%' })
  assert.equal(merchantRanking(records)[0].amount, 35)
  const location = campusSpending(records, [{ id: 1, x: 0.25, y: 0.3, campus: 'a', name: '餐厅' }], { a: { name: '校区' } })
  assert.equal(location.maps[0].cells[0].amount, 35)
  assert.equal(location.top[0].count, 3)
})

test('自定义分类与其余分类下钻、预算跨越 80%/100% 且不重复', () => {
  mockStorage()
  assert.ok(saveExpenseCategory('健身'))
  const records = getBillCategories('expense').map(category => ({ ...base, category }))
  const slices = categorySlices(summarizeMonth(records, '2026-12', 100).categoryStats)
  assert.equal(slices.length, 6)
  const ledger = useLedger()
  ledger.records.value = records
  ledger.currentMonth.value = '2026-12'
  ledger.drillCategory(slices.at(-1))
  assert.deepEqual(ledger.filteredList.value.map(row => row.category), ['医疗', '其他', '健身'])
  assert.deepEqual(budgetCrossings([], records, '2026-12', 100, { 餐饮: 10 }), [
    { name: '本月总', level: 80 }, { name: '餐饮', level: 100 }
  ])
  assert.deepEqual(budgetCrossings(records, [...records, base], '2026-12', 100, { 餐饮: 10 }), [])
})
