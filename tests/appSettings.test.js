import test from 'node:test'
import assert from 'node:assert/strict'
import {
  defaultQuickBillCategories,
  normalizeAppSettings,
  resolveTheme
} from '../src/utils/appSettings.js'

test('应用设置会归一化主题、日程栏方向和气泡分类', () => {
  const normalized = normalizeAppSettings({
    theme: 'dark',
    railDirection: 'vertical',
    quickBillCategories: {
      expense: [' 奶茶 ', '奶茶', '', '这是一个超过十二个字的分类名称'],
      income: ['奖学金']
    }
  })
  assert.equal(normalized.theme, 'dark')
  assert.equal(normalized.railDirection, 'vertical')
  assert.deepEqual(normalized.quickBillCategories.expense, ['奶茶'])
  assert.deepEqual(normalized.quickBillCategories.income, ['奖学金'])

  const fallback = normalizeAppSettings({
    theme: 'blue',
    railDirection: 'diagonal',
    quickBillCategories: { expense: [], income: null }
  })
  assert.equal(fallback.theme, 'system')
  assert.equal(fallback.railDirection, 'horizontal')
  assert.deepEqual(fallback.quickBillCategories, defaultQuickBillCategories())
  assert.equal(resolveTheme('system', true), 'dark')
  assert.equal(resolveTheme('system', false), 'light')
})
