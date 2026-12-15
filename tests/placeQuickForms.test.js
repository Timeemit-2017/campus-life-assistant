import test from 'node:test'
import assert from 'node:assert/strict'
import { usePlaceQuickForms } from '../src/components/map/usePlaceQuickForms.js'

test('夜间快速添加日程：当天结束时间不越过午夜，次日开始时日期同步更新', t => {
  const forms = usePlaceQuickForms({ place: { name: '博学楼' } })
  const now = t.mock.method(Date, 'now', () => new Date(2026, 11, 15, 22, 52).getTime())
  forms.openForm('schedule')
  assert.deepEqual({ ...forms.scheduleForm }, {
    title: '博学楼', date: '2026-12-15', startTime: '23:30', endTime: '23:59'
  })
  now.mock.mockImplementation(() => new Date(2026, 11, 15, 23, 45).getTime())
  forms.openForm('schedule')
  assert.equal(forms.scheduleForm.date, '2026-12-16')
  assert.equal(forms.scheduleForm.startTime, '00:30')
  assert.equal(forms.scheduleForm.endTime, '01:30')
  forms.onStartTimeChange('01:30')
  assert.equal(forms.scheduleForm.endTime, '02:30')
})
