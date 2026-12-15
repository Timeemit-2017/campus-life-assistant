import test from 'node:test'
import assert from 'node:assert/strict'
import { consumeTabShortcut, showScheduleOnMap, switchAppTab } from '../src/utils/navigation.js'

test('课表跳转保留选中日期，只有地图页能消费一次', () => {
  globalThis.uni = {
    switchTab({ url, complete }) {
      assert.equal(url, '/pages/map/index')
      complete()
    }
  }
  showScheduleOnMap({ id: 'class-1', date: '2026-12-22' })
  assert.equal(consumeTabShortcut('ledger'), null)
  assert.deepEqual(consumeTabShortcut('map'), {
    tab: 'map', action: 'nextclass', entryId: 'class-1', date: '2026-12-22'
  })
  assert.equal(consumeTabShortcut('map'), null)
})

test('切页失败不会在下一次打开时带入旧草稿', () => {
  globalThis.uni = {
    switchTab({ fail, complete }) {
      fail()
      complete()
    },
    showToast() {}
  }
  switchAppTab('ledger', { action: 'record', draft: { amount: '12' } })
  assert.equal(consumeTabShortcut('ledger'), null)
})
