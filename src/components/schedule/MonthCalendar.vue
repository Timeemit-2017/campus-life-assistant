<template>
  <view class="month-card">
    <view class="month-weekdays">
      <text
        v-for="label in weekLabels"
        :key="label"
        class="month-weekdays__item"
      >
        {{ label }}
      </text>
    </view>
    <view class="month-grid">
      <button
        v-for="day in days"
        :key="day.key"
        class="plain-button month-day"
        :class="{
          'is-outside': !day.inMonth,
          'is-today': day.isToday,
          'is-selected': day.isSelected,
          'has-exam': day.counts.exam > 0
        }"
        :aria-label="day.monthDay"
        @tap="$emit('select-date', day.key)"
      >
        <text class="month-day__num">{{ day.day }}</text>
        <text
          v-if="day.holiday"
          class="month-day__holiday"
          :class="{ 'is-work': !day.holiday.off }"
        >
          {{ day.holiday.off ? '休' : '班' }}
        </text>
        <view class="month-day__dots">
          <view
            v-if="day.counts.class"
            class="month-dot is-class"
          />
          <view
            v-if="day.counts.exam"
            class="month-dot is-exam"
          />
          <view
            v-if="day.counts.event"
            class="month-dot is-event"
          />
        </view>
      </button>
    </view>
    <view class="month-legend">
      <view class="month-legend__item"><view class="month-dot is-class" /><text>课程</text></view>
      <view class="month-legend__item"><view class="month-dot is-exam" /><text>考试</text></view>
      <view class="month-legend__item"><view class="month-dot is-event" /><text>活动</text></view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { dateKey, formatMonthDay, parseDateKey } from '@/utils/xmuSchedule'
import { holidayFor } from '@/utils/holidays'

const props = defineProps({
  dates: { type: Array, required: true },
  monthKey: { type: String, required: true },
  selectedDate: { type: String, default: '' },
  counts: { type: Object, default: () => ({}) },
  now: { type: Date, default: () => new Date() }
})
defineEmits(['select-date'])

const weekLabels = ['一', '二', '三', '四', '五', '六', '日']
const todayKey = computed(() => dateKey(props.now))
const days = computed(() =>
  props.dates.map((key) => {
    const date = parseDateKey(key)
    return {
      key,
      day: date ? date.getDate() : '',
      monthDay: formatMonthDay(key),
      inMonth: key.slice(0, 7) === props.monthKey,
      isToday: key === todayKey.value,
      isSelected: key === props.selectedDate,
      counts: props.counts[key] || { class: 0, exam: 0, event: 0 },
      holiday: holidayFor(key)
    }
  })
)
</script>

<style scoped lang="scss">
.month-card {
  padding: 14px 12px 10px;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
}
.month-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  margin-bottom: 4px;
}
.month-weekdays__item {
  text-align: center;
  font-size: 10px;
  font-weight: 700;
  color: $color-text-secondary;
}
.month-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}
.month-day {
  position: relative;
  min-height: 48px;
  padding: 4px 0 3px;
  border-radius: 9px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 2px;
  background: $color-bg-soft;
  border: 1px solid transparent;
  &.is-outside {
    opacity: 0.62;
  }
  &.is-today {
    background: $brand-color-light;
  }
  &.is-selected {
    border-color: $brand-deep;
    box-shadow: 0 0 0 2px rgba(79, 109, 133, 0.14);
  }
}
.month-day__num {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.2;
  color: $color-text-primary;
}
.is-today .month-day__num {
  color: $brand-deep;
}
.month-day__holiday {
  position: absolute;
  top: 3px;
  right: 4px;
  padding: 0 2px;
  border-radius: 3px;
  background: $color-error-bg;
  color: $color-error;
  font-size: 8px;
  line-height: 1.45;
  &.is-work {
    background: $color-warning-bg;
    color: $color-warning;
  }
}
.month-day__dots {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 5px;
}
.month-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  &.is-class {
    background: $brand-deep;
  }
  &.is-exam {
    background: $color-error;
  }
  &.is-event {
    background: $color-indigo;
  }
}
.month-legend {
  display: flex;
  justify-content: center;
  gap: 14px;
  margin-top: 10px;
}
.month-legend__item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 9px;
  color: $color-text-secondary;
}
</style>
