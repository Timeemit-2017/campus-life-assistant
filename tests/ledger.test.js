import test from 'node:test'
import assert from 'node:assert/strict'
import { useLedger } from '../src/composables/useLedger.js'
import { BILL_MERCHANT_RULES_KEY, loadLedgerRecords } from '../src/utils/ledger.js'
import { STORAGE_KEYS } from '../src/utils/storage.js'

function setup(records = [], reject = false, findPlaceById) {
  const storage = new Map([[STORAGE_KEYS.LEDGER_RECORDS, records]])
  const messages = []
  globalThis.uni = {
    getStorageSync: (key) => storage.get(key),
    setStorageSync: (key, value) => { if (reject) throw new Error('Storage full'); storage.set(key, value) },
    showToast: ({ title }) => messages.push(title),
    showModal: ({ success }) => success({ confirm: true })
  }
  return { state: useLedger(findPlaceById), storage, messages }
}

const original = { id: 'existing', date: '2026-11-02', type: 'expense', category: '餐饮', amount: 10, merchant: '食堂', note: '午饭', placeId: 7, createdAt: 1, source: 'wechat', sourceOrderId: '00001234', importKey: 'original-key' }

test('editing preserves source identity, old fields and record ID, then remembers confirmed merchant choices', () => {
  const { state, storage } = setup([original])
  state.editRecord(original)
  state.form.amount = '15.20'
  state.form.category = '其他'
  state.form.placeId = 8
  assert.equal(state.submitRecord(), true)
  const saved = loadLedgerRecords()[0]
  assert.equal(saved.id, original.id)
  assert.equal(saved.amount, 15.2)
  assert.equal(saved.sourceOrderId, '00001234')
  assert.equal(saved.source, 'wechat')
  assert.equal(saved.importKey, 'original-key')
  assert.equal(saved.createdAt, 1)
  assert.equal(saved.placeId, 8)
  assert.deepEqual(storage.get(BILL_MERCHANT_RULES_KEY)['merchant:食堂'], { category: '其他', type: 'expense', placeId: 8 })
  assert.equal(state.editingId.value, null)
})

test('map record and place shortcuts include all selected months and clear cleanly', () => {
  const second = { ...original, id: 'december', date: '2026-12-01' }
  const { state } = setup([original, second, { ...second, id: 'elsewhere', placeId: 9 }])
  state.applyShortcut({ action: 'records', recordIds: ['existing', 'december'] })
  assert.equal(state.currentMonth.value, '2026-12')
  assert.equal(state.filteredList.value.length, 2)
  assert.equal(state.allMonths.value, true)
  state.applyShortcut({ action: 'place', placeId: 7 })
  assert.equal(state.filteredList.value.length, 2)
  state.clearMapFilter()
  assert.equal(state.allMonths.value, false)
  assert.equal(state.filteredList.value.length, 2)
  state.applyShortcut({ action: 'record', placeId: 9 })
  assert.equal(state.form.placeId, 9)
  assert.equal(state.editingId.value, null)
})

test('failed saves retain editor and existing records without learning uncommitted corrections', () => {
  const { state, storage, messages } = setup([original], true)
  state.editRecord(original)
  state.form.amount = '20'
  assert.equal(state.submitRecord(), false)
  assert.equal(loadLedgerRecords()[0].amount, 10)
  assert.equal(state.editingId.value, 'existing')
  assert.equal(state.form.amount, '20')
  assert.equal(storage.has(BILL_MERCHANT_RULES_KEY), false)
  assert.match(messages.at(-1), /保存失败/)
})

test('confirmed import rechecks persisted data before writing and deletion cancels stale editing', () => {
  const { state, storage } = setup([original])
  const external = { ...original, id: 'saved-elsewhere', sourceOrderId: 'another', importKey: 'external' }
  storage.set(STORAGE_KEYS.LEDGER_RECORDS, [original, external])
  const pending = { ...original, id: undefined, sourceOrderId: 'new', importKey: 'pending', importLine: 10 }
  const result = state.importRecords([pending, external])
  assert.deepEqual(result, { added: 1, duplicates: 1 })
  assert.equal(loadLedgerRecords().length, 3)
  assert.equal(loadLedgerRecords()[0].importLine, undefined)
  state.editRecord(original)
  state.confirmDelete(original)
  assert.equal(loadLedgerRecords().length, 2)
  assert.equal(state.editingId.value, null)
})

test('地图快记的旧版嵌套 POI 在读取、筛选和编辑中保留，读取不改原记录', () => {
  const place = { placeId: 7, name: '芙蓉餐厅', campus: 'siming', lat: 24.43, lng: 118.09 }
  const quick = { id: 'quick', amount: 9, type: 'expense', category: '餐饮', date: '2026-11-10', place }
  const { state } = setup([quick])
  assert.equal(quick.placeId, undefined)
  state.applyShortcut({ action: 'place', placeId: 7 })
  assert.equal(state.filteredList.value[0].id, 'quick')
  state.editRecord(quick)
  state.form.note = '夜宵'
  assert.ok(state.submitRecord())
  const saved = loadLedgerRecords()[0]
  assert.equal(saved.placeId, 7)
  assert.deepEqual(saved.place, place)
  assert.equal(saved.note, '夜宵')
})

test('地图详情草稿保留金额、日期、备注和自由选点，改选与清除同步更新两种位置字段', () => {
  const place = {
    placeId: null, name: '此处', campus: 'xiangan',
    lat: 24.6, lng: 118.3, x: 0.35, y: 0.44
  }
  const poi = { id: 8, name: '学生超市', campus: 'xiangan', x: 0.3, y: 0.4 }
  const { state } = setup([], false, (id) => id === 8 ? poi : null)
  state.applyShortcut({
    action: 'record',
    placeId: null,
    draft: { place, type: 'income', amount: '15.00', date: '2026-10-01', category: '兼职', note: '助教' }
  })
  assert.equal(state.form.category, '兼职')
  assert.equal(state.form.note, '助教')
  assert.ok(state.submitRecord())
  const saved = loadLedgerRecords()[0]
  assert.equal(saved.amount, 15)
  assert.equal(saved.date, '2026-10-01')
  assert.deepEqual(saved.place, place)
  assert.equal(state.form.place, null)

  state.editRecord(saved)
  state.form.amount = '16.00'
  assert.ok(state.submitRecord())
  assert.deepEqual(loadLedgerRecords()[0].place, place)
  state.editRecord(loadLedgerRecords()[0])
  state.setPlace(8)
  assert.ok(state.submitRecord())
  const moved = loadLedgerRecords()[0]
  assert.equal(moved.placeId, 8)
  assert.equal(moved.place.placeId, 8)
  assert.equal(moved.place.x, 0.3)

  state.editRecord(moved)
  state.setPlace(null)
  assert.ok(state.submitRecord())
  const cleared = loadLedgerRecords()[0]
  assert.equal(cleared.placeId, null)
  assert.equal(cleared.place, null)
})

test('地图下钻按所选记录跨月排序，顶部和导出仍统计整个月份', () => {
  const december = { ...original, id: 'later', date: '2026-12-02' }
  const { state } = setup([original, december, { ...december, id: 'other', amount: 8 }])
  state.applyShortcut({ action: 'records', recordIds: [original.id, december.id] })
  assert.deepEqual(state.filteredList.value.map((item) => item.id), ['later', 'existing'])
  assert.equal(state.summary.value.expense, '18.00')
  let exported = ''
  uni.setClipboardData = ({ data }) => { exported = data }
  state.copyExport()
  assert.match(exported, /2026-12-02/)
  assert.doesNotMatch(exported, /2026-11-02/)
})
