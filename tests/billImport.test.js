import test from 'node:test'
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { billDedupKey, createMerchantMatcher, decodeBillBytes, parseBillCsv, parseCsv, partitionBillImport } from '../src/utils/billImport.js'
import { filterLedgerRecords, formatLedgerExport, summarizeMonth } from '../src/utils/ledger.js'

const header = '交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注'
function row(id, fields = {}) {
  const {
    date = '2026-12-01 12:30:01',
    merchant = '芙蓉餐厅',
    note = '午饭',
    direction = '支出',
    amount = '18.50',
    status = '支付成功'
  } = fields
  return [date, '商户消费', merchant, note, direction, amount, '零钱', status, id, '/', '/'].join(',')
}
const places = [{ id: 7, name: '芙蓉餐厅', aliases: ['芙蓉食堂'] }, { id: 8, name: '学生超市', aliases: [] }]

test('WeChat metadata, BOM, CRLF, multiline and escaped CSV cells preserve physical line numbers', () => {
  const text = '\uFEFF微信支付账单明细\r\n导出时间：2026-12-07\r\n\r\n' + header + '\r\n' + row('00001', { merchant: '"芙蓉餐厅,南区"', note: '"午饭\r\n加蛋"' }) + '\r\n' + row('00002', { note: '"一份""套餐"""' })
  const result = parseBillCsv(text, { places })
  assert.equal(result.source, 'wechat')
  assert.equal(result.rows.length, 2)
  assert.equal(result.rows[0].merchant, '芙蓉餐厅,南区')
  assert.equal(result.rows[0].note, '午饭\n加蛋')
  assert.equal(result.rows[0].placeId, 7)
  assert.equal(result.rows[0].sourceOrderId, '00001')
  assert.equal(result.rows[1].note, '一份"套餐"')
  assert.equal(result.rows[1].importLine, 7)
})

test('Alipay column order, income, neutral transfers and full refunds never inflate spending', () => {
  const text = '支付宝交易记录明细查询\n交易订单号,商户订单号,交易创建时间,付款时间,最近修改时间,交易来源地,类型,交易对方,商品名称,金额（元）,收/支,交易状态,服务费（元）,成功退款（元）,备注,资金状态\n' +
    '001,,2026/12/01 08:01:10,,,,,学生超市,文具,10.00,支出,交易成功,,,,\n' +
    '002,,2026/12/01 08:02:10,,,,,学院,奖学金,1000.00,收入,交易成功,,,,\n' +
    '003,,2026/12/01 08:03:10,,,,,自己,转账,300.00,不计收支,交易成功,,,,\n' +
    '004,,2026/12/01 08:04:10,,,,,超市,退货,100.00,支出,已全额退款,,,,\n' +
    '005,,2026/12/01 08:05:10,,,,,超市,取消,200.00,支出,交易关闭,,,,'
  const parsed = parseBillCsv(text, { places })
  assert.equal(parsed.source, 'alipay')
  assert.equal(parsed.skipped, 1)
  assert.deepEqual(parsed.rows.map((entry) => entry.type), ['expense', 'income', 'neutral', 'neutral'])
  const summary = summarizeMonth(parsed.rows, '2026-12', 100)
  assert.equal(summary.expense, '10.00')
  assert.equal(summary.income, '1000.00')
  assert.equal(summary.balance, '990.00')
  assert.equal(summary.budgetPercent, 10)
  assert.match(formatLedgerExport('2026-12', summary), /不计收支 ¥300.00/)
})

test('商品中的微信字样不会改变支付宝账单来源', () => {
  const csv = [
    '支付宝交易记录明细查询',
    header.replace('当前状态', '交易状态'),
    row('1', { note: '微信读书' })
  ].join('\n')
  const result = parseBillCsv(csv)
  assert.equal(result.source, 'alipay')
  assert.equal(result.rows[0].source, 'alipay')
})

test('同名地点不自动分配校区，完整名称优先于短别名', () => {
  const match = createMerchantMatcher([
    { id: 1, name: '思明书店', aliases: ['书店', '南门店'] },
    { id: 2, name: '翔安书店', aliases: ['书店', '北门店'] }
  ])
  assert.equal(match('校园书店'), null)
  assert.equal(match('校园书店'), null)
  assert.equal(match('南门店北门店'), null)
  assert.equal(match('翔安书店收银台'), 2)
})

test('bad rows report row-specific errors while later valid rows survive', () => {
  const parsed = parseBillCsv(header + '\n' + row('1') + '\n' + row('2', { date: '2026-02-30 12:31:01', amount: '18.555' }) + '\n' + row('3', { direction: '未知' }) + '\n' + row('4'))
  assert.equal(parsed.rows.length, 2)
  assert.equal(parsed.errors.length, 2)
  assert.equal(parsed.errors[0].line, 3)
  assert.match(parsed.errors[0].message, /交易时间无效/)
  assert.match(parsed.errors[0].message, /金额/)
  assert.match(parsed.errors[1].message, /收支方向/)
  assert.throws(() => parseBillCsv('订单,商户\n1,食堂'), /未找到/)
  assert.match(parseCsv('a,b\n"unfinished')[1].error, /引号未闭合/)
})

test('four-field minute-level duplicate key includes order and preserves original identity after edits', () => {
  const original = parseBillCsv(header + '\n' + row('same') + '\n' + row('same', { date: '2026-12-01 12:30:59' }) + '\n' + row('different')).rows
  const partition = partitionBillImport(original, [])
  assert.equal(partition.fresh.length, 2)
  assert.equal(partition.duplicates.length, 1)
  assert.equal(billDedupKey(original[0]), billDedupKey(original[1]))
  const changed = { ...original[0], merchant: '用户修正的名称', amount: 22 }
  assert.equal(partitionBillImport(original, [changed]).fresh.length, 1)
  assert.equal(partitionBillImport(partition.fresh, partition.fresh).fresh.length, 0)
})

test('POI aliases and merchant corrections match safely; ambiguous aliases remain unassigned', () => {
  const matcher = createMerchantMatcher([...places, { id: 9, name: '校内书店', aliases: ['共享别名'] }, { id: 10, name: '校外书店', aliases: ['共享别名'] }])
  assert.equal(matcher('厦门大学芙蓉食堂窗口'), 7)
  assert.equal(matcher('共享别名'), null)
  assert.equal(matcher('不认识的商户'), null)
  const result = parseBillCsv(header + '\n' + row('1'), { places, merchantRules: { 'merchant:芙蓉餐厅': { category: '其他', type: 'expense', placeId: null } } })
  assert.equal(result.rows[0].category, '其他')
  assert.equal(result.rows[0].placeId, null)
})

test('UTF-8 BOM and GBK decoding do not corrupt Chinese merchants', () => {
  assert.equal(decodeBillBytes(new TextEncoder().encode('\uFEFF微信')), '微信')
  assert.equal(decodeBillBytes(Uint8Array.from([0xce, 0xa2, 0xd0, 0xc5])), '微信')
  assert.equal(decodeBillBytes(Uint8Array.from([0xce, 0xa2, 0xd0, 0xc5]), 'gbk'), '微信')
})

test('mini-program decoding works without TextDecoder and rejects malformed UTF-8 instead of mangling it', () => {
  const decoder = globalThis.TextDecoder
  try {
    globalThis.TextDecoder = undefined
    assert.equal(decodeBillBytes(new TextEncoder().encode('\uFEFF微信😀')), '微信😀')
    assert.equal(decodeBillBytes(Uint8Array.from([0xce, 0xa2, 0xd0, 0xc5])), '微信')
    assert.equal(decodeBillBytes(Uint8Array.from([0x80]), 'gbk'), '€')
    for (const bytes of [[0xc0, 0x80], [0xed, 0xa0, 0x80], [0xf4, 0x90, 0x80, 0x80], [0xe4, 0xb8]]) {
      assert.throws(() => decodeBillBytes(Uint8Array.from(bytes), 'utf-8'), /编码无效/)
    }
  } finally { globalThis.TextDecoder = decoder }
})

test('old manual bills stay visible and optional filters combine without changing source records', () => {
  const old = { id: 'old', type: 'expense', date: '2026-12-01', category: '餐饮', amount: 12, note: '午饭' }
  const imported = { ...old, id: 'new', placeId: 7, merchant: '芙蓉餐厅', sourceOrderId: '000123' }
  assert.equal(filterLedgerRecords([old, imported]).length, 2)
  assert.deepEqual(filterLedgerRecords([old, imported], { placeId: 7, category: '餐饮', query: '000123' }).map((entry) => entry.id), ['new'])
  assert.equal(summarizeMonth([old, imported], '2026-12', 100).expense, '24.00')
  assert.equal(old.placeId, undefined)
})

test('10,000-row import stays within the 10 second parsing budget and reimport adds zero', () => {
  const text = header + '\n' + Array.from({ length: 10000 }, (_, index) => row(String(index).padStart(15, '0'))).join('\n')
  const started = performance.now()
  const result = parseBillCsv(text, { places })
  assert.equal(result.rows.length, 10000)
  assert.equal(result.errors.length, 0)
  assert.equal(partitionBillImport(result.rows, result.rows).fresh.length, 0)
  assert.ok(performance.now() - started < 10000)
})
