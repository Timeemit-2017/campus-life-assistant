import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { resolveObjectURL } from 'node:buffer'
import { parseScheduleImport } from '../src/utils/scheduleImport.js'

const script = readFileSync(new URL('../docs/userscript/xmu-jw-ics.user.js', import.meta.url), 'utf8')

async function runExport({ pick = '2', approve = true, user = 'student-test', page = '' } = {}) {
  const result = { requests: [], alerts: [], buttons: [] }
  const course = { KCMC: '大学英语', XQ: '3', KSJCDM: '3', JSJCDM: '4', ZCBH: '10101', JASMC: '南强二 301' }
  const responses = {
    'kfdxnxqcx.do': { datas: { kfdxnxqcx: { rows: [{ XNXQDM: '20252' }, { XNXQDM: '20261' }] } } },
    'getCurrentUser.do': { datas: { getCurrentUser: { user_id: user } } },
    'queryXsskjc.do': { data: [{ DM: '3', KSSJ: '1010', JSSJ: '1055' }] },
    'queryXspkjg.do': { pkjgList: [
      { ...course, JSXM: '王老师' }, { ...course, JSXM: '李老师' },
      { ...course, KCMC: '待排课', XQ: '' }
    ] }
  }
  let click
  runInNewContext(script, {
    URL, URLSearchParams, Blob, TextEncoder,
    location: new URL('https://jw.xmu.edu.cn/gsapp/sys/wdkbapp/index.do'),
    document: {
      getElementById() {},
      body: { innerText: page, appendChild(el) { if (el.id) result.buttons.push(el.id) } },
      createElement: () => ({
        style: {}, addEventListener(_, fn) { click = fn }, remove() {},
        click() { result.file = this.download; result.blob = resolveObjectURL(this.href) }
      })
    },
    localStorage: { getItem() {}, setItem() {} },
    prompt: (msg, initial) => msg.includes('学期') ? pick : initial,
    confirm: text => { result.summary = text; return approve },
    alert: message => result.alerts.push(message),
    setTimeout: fn => fn(),
    fetch: async (path, options) => {
      const url = new URL(path, 'https://jw.xmu.edu.cn/')
      result.requests.push({ url, options })
      return { ok: true, text: async () => JSON.stringify(responses[url.pathname.split('/').pop()]) }
    }
  })
  assert.deepEqual(result.requests, [])
  click()
  await new Promise(resolve => setImmediate(resolve))
  return result
}

test('教务脚本只在点击后读取本人课表，生成的 ICS 可导入并合并多周课程', async () => {
  const r = await runExport()
  assert.deepEqual(r.alerts, [])
  assert.deepEqual(r.buttons, ['cla-export-ics'])
  assert.equal(r.requests.length, 4)
  for (const { url, options } of r.requests) {
    assert.equal(url.origin, 'https://jw.xmu.edu.cn')
    assert.equal(options.mode, 'same-origin')
  }
  assert.match(r.requests.at(-1).options.body, /XNXQDM=20261/)
  assert.match(r.summary, /待排课/)
  assert.equal(r.file, 'xmu-timetable-20261.ics')
  const text = await r.blob.text()
  assert.doesNotMatch(text, /student-test/)
  assert.match(text, /DTEND:20260909T115000/)
  const parsed = parseScheduleImport(text)
  assert.deepEqual(parsed.errors, [])
  assert.equal(parsed.meta.termStart, '2026-09-07')
  assert.equal(parsed.entries.length, 1)
  const [entry] = parsed.entries
  assert.deepEqual(entry.weeks, [1, 3, 5])
  assert.equal(entry.locationText, '南强二 301')
  assert.equal(entry.teacher, '王老师, 李老师')
  assert.equal(entry.weekday, 3)
  assert.equal(entry.endPeriod, 4)
})

test('取消选学期、无法确认登录用户或拒绝下载均不会导出', async () => {
  const cancelled = await runExport({ pick: null })
  assert.equal(cancelled.requests.length, 1)
  assert.deepEqual(cancelled.alerts, [])
  const loggedOut = await runExport({ user: '' })
  assert.equal(loggedOut.requests.length, 2)
  assert.match(loggedOut.alerts[0], /未识别到学号/)
  const declined = await runExport({ approve: false })
  for (const result of [cancelled, loggedOut, declined]) assert.equal(result.file, undefined)
})

test('学生课表页已显示学号，即使身份接口没有 user_id 也能导出', async () => {
  const r = await runExport({ page: '院系：示例学院  学号：\n 20260000123456 姓名：示例', user: '' })
  assert.deepEqual(r.alerts, [])
  assert.equal(r.requests.length, 3)
  for (const { url, options } of r.requests.slice(1)) {
    assert.match(url.pathname, /\/wdkcb\//)
    assert.equal(new URLSearchParams(options.body).get('XH'), '20260000123456')
  }
  assert.doesNotMatch(await r.blob.text(), /20260000123456/)
})
