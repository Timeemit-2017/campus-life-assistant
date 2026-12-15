import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { STORAGE_KEYS } from '../src/utils/storage.js'
import { createEntry } from '../src/utils/schedule.js'

// 通过项目自己的 Vite 解析别名、Vue 和校园地点 JSON，不启动网络服务。
const vite = await createServer({
  configFile: false,
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { useSchedule } = await vite.ssrLoadModule('/src/composables/useSchedule.js')
const { useScheduleActions } = await vite.ssrLoadModule('/src/pages/schedule/useScheduleActions.js')

const monday = '2026-12-14'
const tuesday = '2026-12-15'
const nextMonday = '2026-12-21'
const course = createEntry('class', { title: '高等数学', weekday: 1, weeks: [1, 2] })
const move = { mode: 'move', sourceDate: monday, targetDate: tuesday, classIds: [course.id] }

function setup(t, entries = [course]) {
  const store = new Map([
    [STORAGE_KEYS.SCHEDULE_SETTINGS, { termStartMode: 'manual', termStart: monday }],
    [STORAGE_KEYS.SCHEDULE_ENTRIES, entries]
  ])
  globalThis.uni = {
    getStorageSync: key => store.get(key),
    setStorageSync: (key, value) => store.set(key, value),
    showToast() {}
  }
  t.after(() => { delete globalThis.uni })
  const schedule = useSchedule()
  schedule.selectDate(monday)
  return { schedule, actions: useScheduleActions(schedule), store }
}

test('从调课当天编辑课程，不改变原课星期和后续周次', t => {
  const { schedule, actions } = setup(t)
  actions.handleShift(move)
  const [shifted] = schedule.dayOccurrences.value
  assert.equal(shifted.weekday, 2)
  actions.openEdit(shifted)
  actions.handleSave({ ...actions.editorEntry.value, title: '数学分析' })
  schedule.reload()
  assert.equal(schedule.dayOccurrences.value[0].title, '数学分析')
  schedule.selectDate(nextMonday)
  assert.equal(schedule.dayOccurrences.value[0].weekday, 1)
})

test('编辑每周活动不改变首次日期，也不跳回第一周', t => {
  const event = createEntry('event', { date: monday, title: '例会', repeatWeekly: true })
  const { schedule, actions } = setup(t, [event])
  schedule.selectDate(nextMonday)
  actions.openExtra(schedule.dayOccurrences.value[0])
  actions.handleSave({ ...actions.editorEntry.value, title: '部门例会' })
  schedule.reload()
  assert.equal(schedule.selectedDate.value, nextMonday)
  assert.equal(schedule.findEntry(event.id).date, monday)
})

test('调入课程不再参与调课，当天已空仍可撤销原调课', t => {
  const { schedule, actions } = setup(t)
  actions.handleShift(move)
  assert.deepEqual(actions.dayClassIds.value, [])
  assert.equal(schedule.addShift({ ...move, sourceDate: tuesday, targetDate: '2026-12-16' }), false)
  schedule.reload()
  assert.equal(schedule.shifts.value.length, 1)
  schedule.selectDate(monday)
  assert.deepEqual(schedule.dayOccurrences.value, [])
  actions.openShift()
  assert.ok(actions.shiftOpen.value)
  assert.ok(schedule.removeShift(schedule.shifts.value[0].id))
  schedule.reload()
  assert.deepEqual(actions.dayClassIds.value, [course.id])
  schedule.selectDate(tuesday)
  assert.deepEqual(schedule.dayOccurrences.value, [])
})

test('删除与替换课程后只显示仍有效的调课，不改写旧存储', t => {
  const other = createEntry('class', { title: '大学英语', weekday: 1, weeks: [1] })
  const { schedule, actions, store } = setup(t, [course, other])
  const classIds = [course.id, other.id]
  actions.handleShift({ ...move, classIds })
  assert.ok(schedule.remove(course.id))
  assert.deepEqual(schedule.shifts.value[0].classIds, [other.id])
  schedule.importEntries([{ ...other, id: 'new' }], 'replace')
  schedule.reload()
  assert.deepEqual(schedule.shifts.value, [])
  assert.deepEqual(store.get(STORAGE_KEYS.SCHEDULE_SHIFTS)[0].classIds, classIds)
})
