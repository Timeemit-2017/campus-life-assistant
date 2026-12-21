import test from 'node:test'
import assert from 'node:assert/strict'

test('微信自定义导航随胶囊位置变化，异常时按状态栏高度回退', async (t) => {
  const original = globalThis.uni
  t.after(() => {
    if (original === undefined) delete globalThis.uni
    else globalThis.uni = original
  })
  let resize
  globalThis.uni = {
    getMenuButtonBoundingClientRect: () => ({ bottom: 79.5 }),
    getWindowInfo: () => ({ statusBarHeight: 38 }),
    onWindowResize: callback => { resize = callback }
  }
  const { useAppSettings } = await import('../src/composables/useAppSettings.js')
  const { headerStyle } = useAppSettings()
  assert.equal(headerStyle.value['--header-inset'], '80px')
  uni.getMenuButtonBoundingClientRect = () => ({ bottom: 0 })
  resize()
  assert.equal(headerStyle.value['--header-inset'], '82px')
  uni.getMenuButtonBoundingClientRect = () => { throw new Error('unavailable') }
  delete uni.getWindowInfo
  resize()
  assert.equal(headerStyle.value['--header-inset'], '64px')
})
