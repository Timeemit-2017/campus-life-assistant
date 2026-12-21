import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { buildBookmark } from '../scripts/xmuBookmark.mjs'
import { parseScheduleImport } from '../src/utils/scheduleImport.js'

const bookmark = await buildBookmark()
async function run({ origin = 'https://jw.xmu.edu.cn', choice = '2', denied = false } = {}) {
  const result = { urls: [], alerts: [] }
  const row = { KCMC: '物理', XQ: 2, KSJCDM: '3', JSJCDM: '4', ZCBH: '010101', JASMC: '教室A', XH: 'private-id' }
  const payload = [
    { datas: { kfdxnxqcx: { rows: [{ XNXQDM: '20252' }, { XNXQDM: '2026-2027-1' }] } } },
    { datas: { getCurrentUser: { user_id: 'private-id' } } },
    { data: { pkjgList: [{ ...row, JSXM: '甲' }, { ...row, JSXM: '乙' }, { ...row, XQ: 0 }] } }
  ]
  runInNewContext(decodeURIComponent(bookmark.slice('javascript:'.length)), {
    location: { origin }, URLSearchParams,
    alert: msg => result.alerts.push(msg),
    prompt(msg, initial) {
      if (msg.includes('学期')) return choice
      result.manual = initial
    },
    navigator: { clipboard: { async writeText(value) {
      if (denied) throw Error()
      result.copy = value
    } } },
    async fetch(url, options) {
      result.urls.push([url, options])
      return { ok: true, json: () => payload.shift() }
    }
  })
  await new Promise(resolve => setImmediate(resolve))
  return result
}

test('手机书签只查询同源课表，按学期解析双周课程并合并教师', async () => {
  assert.match(bookmark, /^javascript:\S+$/)
  assert.ok(bookmark.length < 2048)
  const result = await run()
  assert.equal(result.urls.length, 3)
  for (const [path, options] of result.urls) {
    assert.match(path, /^\/(jwapp|gsapp)\//)
    assert.equal(options.mode, 'same-origin')
  }
  assert.equal(result.urls[2][1].body.get('XNXQDM'), '2026-2027-1')
  assert.doesNotMatch(result.copy, /private-id/)
  const parsed = parseScheduleImport(result.copy)
  assert.equal(parsed.meta.termStart, '2026-09-07')
  assert.equal(parsed.errors.length, 1)
  assert.equal(parsed.entries.length, 1)
  assert.deepEqual(parsed.entries[0].weeks, [2, 4, 6])
  assert.equal(parsed.entries[0].teacher, '甲, 乙')
  assert.equal(parsed.entries[0].endPeriod, 4)
})

test('无剪贴板权限可手动复制，截断数据及考试模式均拒绝导入', async () => {
  const { manual } = await run({ denied: true })
  assert.equal(parseScheduleImport(manual).entries.length, 1)
  assert.equal(parseScheduleImport(manual.slice(0, -1)).entries.length, 0)
  assert.equal(parseScheduleImport(manual, { mode: 'exam' }).entries.length, 0)
})

test('其他域名、取消选学期均不读取个人课表', async () => {
  assert.equal((await run({ origin: 'https://jw.xmu.edu.cn.example.org' })).urls.length, 0)
  assert.equal((await run({ choice: null })).urls.length, 1)
})
