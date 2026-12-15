<template>
  <view>
    <view class="week-toolbar">
      <button
        class="week-toolbar__arrow"
        aria-label="上一周"
        @tap="$emit('week', -1)"
      >
        ‹
      </button>
      <view class="week-toolbar__label">
        <text>第 {{ weekNumber }} 周</text>
        <text>{{ weekRangeLabel }}</text>
      </view>
      <button
        class="week-toolbar__arrow"
        aria-label="下一周"
        @tap="$emit('week', 1)"
      >
        ›
      </button>
      <button
        class="week-toolbar__today"
        @tap="$emit('today')"
      >
        回到本周
      </button>
    </view>

    <WeekTimetable
      :dates="dates"
      :periods="periods"
      :occurrences="occurrences"
      :selected-date="selectedDate"
      :now="now"
      @select-date="$emit('date', $event)"
      @select-entry="$emit('edit', $event)"
    />

    <view
      v-if="weekExtras.length"
      class="week-extra"
    >
      <view class="week-extra__head">
        <text class="week-extra__title">本周考试与活动</text>
        <button
          class="week-extra__more"
          @tap="$emit('list')"
        >
          全部 ›
        </button>
      </view>
      <button
        v-for="item in weekExtras.slice(0, 6)"
        :key="'extra-' + item.id + item.date"
        class="week-extra__item"
        :class="'is-' + item.kind"
        @tap="$emit('extra', item)"
      >
        <text class="week-extra__kind">{{ kindMeta(item.kind).label }}</text>
        <text class="week-extra__name">{{ item.title }}</text>
        <text class="week-extra__meta">
          {{ formatDateWithWeekday(item.date) }} {{ item.allDay ? '全天' : item.startTime + '-' + item.endTime }}
        </text>
      </button>
    </view>

    <view
      v-if="conflictCount"
      class="conflict-tip"
      @tap="$emit('list')"
    >
      <text>有 {{ conflictCount }} 处课程时间冲突</text>
      <text>查看清单 ›</text>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import WeekTimetable from './WeekTimetable.vue'
import { kindMeta } from '@/utils/schedule'
import { formatDateWithWeekday } from '@/utils/xmuSchedule'

defineEmits(['week', 'today', 'date', 'edit', 'extra', 'list'])
const props = defineProps({
  weekNumber: Number, weekRangeLabel: String, dates: Array, periods: Array,
  occurrences: Array, selectedDate: String, now: Date, conflictCount: Number
})

const weekExtras = computed(() =>
  props.occurrences
    .filter((item) => item.kind !== 'class')
    .sort(
      (a, b) =>
        String(a.date).localeCompare(String(b.date)) ||
        (a.startMinutes || 0) - (b.startMinutes || 0)
    )
)
</script>

<style scoped lang="scss">
.week-toolbar {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: $space-sm;
}
.week-toolbar__arrow {
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
  background: $color-bg-card;
  border: 1px solid $color-border;
  color: $brand-deep;
  font-size: 30rpx;
  line-height: 1;
}
.week-toolbar__label {
  flex: 1;
  text-align: center;
  text {
    display: block;
    &:first-child {
      font-size: 24rpx;
      font-weight: 750;
    }
    &:last-child {
      font-size: 20rpx;
      color: $color-text-secondary;
    }
  }
}
.week-toolbar__today {
  padding: 10rpx 16rpx;
  border-radius: 999rpx;
  border: 1px solid $color-border;
  background: $color-bg-card;
  color: $brand-deep;
  font-size: 20rpx;
  font-weight: 700;
}
.week-extra {
  margin-top: $space-sm;
  padding: 18rpx 20rpx;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
}
.week-extra__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6rpx;
}
.week-extra__title {
  font-size: 24rpx;
  font-weight: 750;
}
.week-extra__more {
  font-size: 20rpx;
  font-weight: 700;
  color: $brand-deep;
}
.week-extra__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 12rpx 0;
  border-top: 1rpx solid $color-bg-soft;
  text-align: left;
  &:first-of-type {
    border-top: 0;
  }
}
.week-extra__kind {
  flex-shrink: 0;
  padding: 2rpx 8rpx;
  border-radius: 999rpx;
  background: $color-error-bg;
  color: $color-error;
  font-size: 18rpx;
  font-weight: 700;
  &.is-event {
    background: $color-indigo-bg;
    color: $color-indigo;
  }
}
.week-extra__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 22rpx;
  font-weight: 700;
}
.week-extra__meta {
  flex-shrink: 0;
  font-size: 19rpx;
  color: $color-text-secondary;
}
.conflict-tip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: $space-sm;
  padding: 16rpx 20rpx;
  border-radius: $radius-sm;
  background: $color-warning-bg;
  color: $color-warning;
  font-size: 21rpx;
  font-weight: 700;
}
</style>
