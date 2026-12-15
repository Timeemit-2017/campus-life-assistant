import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { utils, write } from 'xlsx'
import { readWorkbook } from '../src/utils/workbook.js'
import { campusRoute, roadGraph } from '../src/utils/campusRoute.js'
import { searchPlaces } from '../src/utils/map.js'
import { filterSchedule, billMarkers, scheduleMarkers, schedulePin } from '../src/utils/mapLayers.js'
import { attachPlaces, createEntry, findNextOccurrence, occurrencesOn } from '../src/utils/schedule.js'
import { parseScheduleImport, mergeImportedEntries, IMPORT_SAMPLE } from '../src/utils/scheduleImport.js'
import { createDefaultSettings } from '../src/utils/xmuSchedule.js'
import { collectDueReminders } from '../src/utils/reminders.js'
import { clearLocalData, localSnapshot, exportLocalData } from '../src/utils/localData.js'
import { STORAGE_KEYS as keys } from '../src/utils/storage.js'
import { restoreLocalSchedule } from '../src/utils/restoreSchedule.js'

const settings = createDefaultSettings()
const date = '2026-12-15'
const activity = createEntry('event', {
  date, title: '自习', icon: 'book', startTime: '09:00', endTime: '10:00',
  locationText: '图书馆', placeId: 2, billIds: ['a', 'b', 'b']
})

test('日程保留明确选择的同名楼栋、图标及账单关联', () => {
  const places = [1, 2].map(id => ({ id, name: '图书馆', campus: 'siming' }))
  const [entry] = attachPlaces([activity], places)
  assert.equal(entry.placeId, 2)
  assert.equal(entry.icon, 'book')
  assert.deepEqual(entry.billIds, ['a', 'b'])
  assert.equal(occurrencesOn(date, [{ ...entry, archived: true }], settings).length, 0)
})

test('已完成活动不再提醒；日程按实际重叠节次筛选并显示倒计时', () => {
  const now = new Date(date + 'T08:45:00')
  const done = { ...activity, completedDates: [date] }
  assert.equal(findNextOccurrence([done], settings, now), null)
  assert.deepEqual(collectDueReminders([done], settings, [], now), [])
  const events = occurrencesOn(date, [activity, done], settings)
  assert.equal(filterSchedule(events, 'event', 2, settings).length, 1)
  assert.equal(filterSchedule(events, 'class', 2, settings).length, 0)
  const pin = schedulePin({ ...events[0], place: { x: 0.4, y: 0.5 } }, now)
  assert.equal(pin.short, '15分钟后')
})

test('密集标记保留各地点明细，放大拆分同楼课程', () => {
  const items = [1, 2].map(id => ({ id, x: 0.45, y: 0.4, count: id, amount: id * 1.23 }))
  const [group] = billMarkers(items, 600, 800, 2)
  assert.deepEqual(group.members, [1, 2])
  assert.equal(group.amount, 3.69)
  assert.equal(group.count, 3)
  assert.deepEqual(scheduleMarkers(items, 600, 800, 1)[0].ids, [1, 2])
  const pins = scheduleMarkers(items, 1800, 2400, 3)
  assert.notEqual(pins[0].dy, pins[1].dy)
})

test('拼音全拼、首字母和别名搜索', () => {
  const places = [{ name: '德旺图书馆', aliases: ['芙蓉湖'] }]
  for (const query of ['dewang', 'dwt', 'frh']) assert.equal(searchPlaces(places, query).length, 1)
})

for (const campus of ['siming', 'xiangan']) {
  test(campus + ' 底图可生成连通路线，校外坐标拒绝规划', () => {
    const file = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
    const meta = JSON.parse(file('data/campus/vector-maps.json'))[campus]
    const graph = roadGraph(file('static/maps/' + campus + '.svg'), meta.bounds)
    const places = JSON.parse(file('data/campus/' + campus + '.json')).places
      .map(place => ({ ...place, ...meta.positions[place.id] }))
      .filter(place => place.lat && place.status !== 'unverified-source')
    const [from, , to] = places
    const route = campusRoute(graph, from, to)
    assert.ok(route.points.length > 3 && route.meters > 0)
    assert.ok(campusRoute(graph, from, to, 'bike').minutes <= route.minutes)
    assert.equal(campusRoute(graph, { lat: 1, lng: 1 }, to), null)
    if (campus === 'xiangan') {
      const canteen = places.find(place => place.name === '竞丰餐厅')
      const library = places.find(place => place.name === '德旺图书馆')
      const connected = campusRoute(graph, canteen, library)
      assert.ok(connected.points.length > 3)
      assert.ok(graph.distance(connected.points[0], connected.points[1]) < 50)
    }
  })
}

for (const bookType of ['xls', 'xlsx']) {
  test(bookType + ' 教务表格导入和重复检测', () => {
    const book = utils.book_new()
    utils.book_append_sheet(book, utils.aoa_to_sheet(IMPORT_SAMPLE.split('\n').map(row => row.split(','))))
    const bytes = write(book, { bookType, type: 'array' })
    const { entries } = parseScheduleImport(readWorkbook(bytes))
    assert.equal(entries.length, 3)
    assert.equal(mergeImportedEntries(entries, entries).duplicates, 3)
    assert.equal(mergeImportedEntries(entries, [activity], 'replace').entries.length, 4)
  })
}

function mockStorage(t, entries) {
  const store = new Map(entries)
  globalThis.uni = {
    getStorageSync: key => store.get(key),
    setStorageSync: (key, value) => store.set(key, value),
    removeStorageSync: key => store.delete(key)
  }
  t.after(() => { delete globalThis.uni })
  return store
}

test('全量导出排除登录标识，删除边界限定在应用键', t => {
  const store = mockStorage(t, [
    ['other', 42], [keys.CLOUD_CLIENT_KEY, 'private'],
    [keys.ACCOUNT_PROFILE, { userId: 'private', nickname: '小夏' }],
    [keys.BILL_CATEGORY_BUDGETS, { 交通: 500 }], [keys.SCHEDULE_SHIFTS, [{ id: 'shift' }]]
  ])
  assert.equal(localSnapshot().data[keys.ACCOUNT_PROFILE].nickname, '小夏')
  assert.ok(!exportLocalData('json').includes('private'))
  assert.ok(exportLocalData('csv').includes('交通'))
  assert.deepEqual(clearLocalData(), [])
  assert.deepEqual([...store], [['other', 42]])
})

test('恢复备份时只保留本机同一活动的账单关联', t => {
  const store = mockStorage(t, [[keys.SCHEDULE_ENTRIES, [activity]]])
  const entries = [activity, { ...activity, id: 'other' }].map(item => ({ ...item, billIds: ['remote'] }))
  restoreLocalSchedule({ entries, settings })
  assert.deepEqual(store.get(keys.SCHEDULE_ENTRIES).map(item => item.billIds), [['a', 'b'], []])
})

test('恢复失败时保留原日程，坏数据不写入', t => {
  const store = mockStorage(t, [[keys.SCHEDULE_ENTRIES, ['原日程']]])
  const payload = { entries: [activity], settings, shifts: [] }
  assert.throws(() => restoreLocalSchedule({ ...payload, entries: [{}] }), /无效/)
  uni.setStorageSync = (key, data) => {
    if (key === keys.SCHEDULE_SHIFTS) throw new Error('磁盘已满')
    store.set(key, data)
  }
  assert.throws(() => restoreLocalSchedule(payload), /还原/)
  assert.deepEqual([...store], [[keys.SCHEDULE_ENTRIES, ['原日程']]])
})
