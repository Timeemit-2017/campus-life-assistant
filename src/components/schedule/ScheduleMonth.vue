<template>
  <view>
    <view class="month-toolbar">
      <button
        class="month-toolbar__arrow"
        aria-label="上个月"
        @tap="move(-1)"
      >
        ‹
      </button>
      <view class="month-toolbar__label">
        <text class="month-toolbar__month">{{ monthLabelText }}</text>
        <text class="month-toolbar__hint">点日期查看当日日程</text>
      </view>
      <button
        class="month-toolbar__arrow"
        aria-label="下个月"
        @tap="move(1)"
      >
        ›
      </button>
      <button
        class="month-toolbar__today"
        @tap="$emit('today')"
      >
        本月
      </button>
    </view>

    <MonthCalendar
      :dates="monthDates"
      :month-key="monthAnchor"
      :selected-date="selectedDate"
      :counts="monthCounts"
      :now="now"
      @select-date="$emit('date', $event)"
    />
  </view>
</template>

<script setup>
import { computed } from 'vue'
import MonthCalendar from './MonthCalendar.vue'
import { monthLabel, monthMatrixDates, shiftMonth } from '@/utils/xmuSchedule'
import { occurrencesOn } from '@/utils/schedule'

const emit = defineEmits(['today', 'date'])
const props = defineProps({
  selectedDate: String, entries: Array, settings: Object, shifts: Array, now: Date
})
const monthAnchor = computed(() => props.selectedDate.slice(0, 7))
const monthDates = computed(() => monthMatrixDates(monthAnchor.value))
const monthLabelText = computed(() => monthLabel(monthAnchor.value))
const monthCounts = computed(() => {
  const map = {}
  for (const key of monthDates.value) {
    const items = occurrencesOn(key, props.entries, props.settings, props.shifts)
    map[key] = {
      class: items.filter((item) => item.kind === 'class').length,
      exam: items.filter((item) => item.kind === 'exam').length,
      event: items.filter((item) => item.kind === 'event').length
    }
  }
  return map
})

function move(amount) {
  emit('date', shiftMonth(monthAnchor.value, amount) + '-01')
}
</script>

<style scoped lang="scss">
.month-toolbar {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: $space-sm;
}
.month-toolbar__arrow {
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
  background: $color-bg-card;
  border: 1px solid $color-border;
  color: $brand-deep;
  font-size: 30rpx;
  line-height: 1;
}
.month-toolbar__label {
  flex: 1;
  text-align: center;
}
.month-toolbar__month {
  display: block;
  font-size: 26rpx;
  font-weight: 750;
}
.month-toolbar__hint {
  display: block;
  font-size: 19rpx;
  color: $color-text-secondary;
}
.month-toolbar__today {
  padding: 10rpx 16rpx;
  border-radius: 999rpx;
  border: 1px solid $color-border;
  background: $color-bg-card;
  color: $brand-deep;
  font-size: 20rpx;
  font-weight: 700;
}
</style>
