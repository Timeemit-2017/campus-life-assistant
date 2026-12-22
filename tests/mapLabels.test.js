import assert from 'node:assert/strict'
import test from 'node:test'
import { layoutMapLabels } from '../src/utils/mapLabels.js'
import { distanceScale } from '../src/utils/map.js'

const screen = { width: 390, height: 784, insets: { top: 124, right: 60, bottom: 36 } }
const library = { id: 1, name: '德旺图书馆', cat: '教学', screenX: 230, screenY: 410 }
const dorm = { id: 2, name: '国光2号楼', cat: '宿舍', screenX: 90, screenY: 540 }

test('全景保留地标，放大或筛选后显示宿舍，锚点不随文字移动', () => {
  assert.deepEqual(layoutMapLabels([dorm, library], screen).map(p => p.id), [1])
  for (const detail of [{ scale: 2 }, { filtered: true }]) {
    const pin = layoutMapLabels([dorm], { ...screen, ...detail })[0]
    assert.ok(pin.label)
    assert.equal(pin.screenX, dorm.screenX)
    assert.equal(pin.screenY, dorm.screenY)
  }
})

test('重合时保留选中地点；文字避开定位和浮动工具栏', () => {
  const dense = { ...dorm, screenX: library.screenX, screenY: library.screenY }
  const pins = layoutMapLabels([library, dense], {
    ...screen, selectedId: 2, location: { x: 170, y: 410 }, showLabels: false
  })
  assert.deepEqual(pins.map(p => p.id), [2])
  const { label } = pins[0]
  assert.ok(label.x + label.w <= screen.width - screen.insets.right)
  assert.ok(label.y > 424 || label.y + label.h < 396)
})

test('日程卡标记优先于同位置楼名，关闭标注时仍可点地点', () => {
  const overlays = [{ x: 230, y: 420, showLabel: true }]
  assert.equal(layoutMapLabels([library], { ...screen, overlays }).length, 0)
  const [pin] = layoutMapLabels([library], { ...screen, showLabels: false })
  assert.equal(pin.id, library.id)
  assert.equal(pin.label, null)
})

test('预留边距不裁掉图钉，四边部分可见时保留标注', () => {
  for (const [screenX, screenY] of [[100, 122], [340, 200], [-4, 400], [395, 400], [120, -4], [180, 790]]) {
    assert.ok(layoutMapLabels([{ ...library, screenX, screenY }], screen)[0]?.label)
  }
  assert.ok(layoutMapLabels([{ ...library, screenX: -40 }], screen)[0]?.label)
  assert.deepEqual(layoutMapLabels([{ ...library, screenX: -280 }], screen), [])
  assert.deepEqual(layoutMapLabels([{ ...library, screenX: -40 }], { ...screen, showLabels: false }), [])
})

test('比例尺以校区中纬度折算，随底图缩放更新整刻度', () => {
  const bounds = { west: 118.3, east: 118.32, south: 24.6, north: 24.62 }
  assert.deepEqual(distanceScale(bounds, 1200), { meters: 100, pixels: 59 })
  assert.deepEqual(distanceScale(bounds, 2400), { meters: 50, pixels: 59 })
})
