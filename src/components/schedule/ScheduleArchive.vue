<template>
  <view>
    <view class="archive-toolbar">
      <view class="archive-toolbar__copy">
        <text class="archive-toolbar__title">已归档日程</text>
        <text class="archive-toolbar__desc">已完成或已过期的日程会自动归档到这里，点击可编辑或恢复。</text>
      </view>
      <button
        class="archive-toolbar__back"
        @tap="$emit('back')"
      >
        返回清单
      </button>
    </view>

    <view
      v-if="!entries.length"
      class="archive-empty"
    >
      <text class="archive-empty__title">暂无已归档日程</text>
      <text class="archive-empty__desc">标记为已完成、超过结束时间或手动归档的日程会显示在这里。</text>
    </view>

    <view
      v-for="entry in sortedEntries"
      :key="entry.id"
      class="archive-row"
      @tap="$emit('edit', entry)"
    >
      <text
        class="archive-row__kind"
        :class="'is-' + entry.kind"
      >
        {{ kindMeta(entry.kind).label }}
      </text>
      <view class="archive-row__body">
        <view class="archive-row__head">
          <text class="archive-row__title">{{ entry.title }}</text>
          <text
            class="archive-row__reason"
            :class="'is-' + (entry.archiveReason || 'manual')"
          >
            {{ entry.archiveLabel || '已归档' }}
          </text>
        </view>
        <text class="archive-row__meta">{{ entrySummary(entry) }}</text>
      </view>
      <text class="archive-row__arrow">›</text>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { periodWindow } from '@/utils/xmuSchedule'
import { kindMeta, weekdayLabel, weeksToText } from '@/utils/schedule'

const props = defineProps({
  entries: { type: Array, default: () => [] },
  settings: { type: Object, default: () => ({}) }
})
defineEmits(['edit', 'back'])

const sortedEntries = computed(() => {
  const order = { class: 0, exam: 1, event: 2 }
  return [...props.entries].sort((a, b) => {
    if (order[a.kind] !== order[b.kind]) return order[a.kind] - order[b.kind]
    if (a.kind === 'class')
      return a.weekday - b.weekday || a.startPeriod - b.startPeriod || a.title.localeCompare(b.title, 'zh-CN')
    return (
      String(b.date).localeCompare(String(a.date)) ||
      String(b.startTime).localeCompare(String(a.startTime))
    )
  })
})

function entrySummary(entry) {
  const location = entry.locationText || entry.placeName || '未定位'
  if (entry.kind === 'class') {
    const window = periodWindow(entry.startPeriod, entry.endPeriod, props.settings)
    const time = window ? ` ${window.startTime}-${window.endTime}` : ''
    return `${weekdayLabel(entry.weekday)} 第${entry.startPeriod}-${entry.endPeriod}节${time} · ${weeksToText(entry.weeks)} · ${location}`
  }
  const time = entry.allDay ? '全天' : `${entry.startTime}-${entry.endTime}`
  return `${entry.date} ${time} · ${location}`
}
</script>

<style scoped lang="scss">
.archive-toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: $space-base;
}
.archive-toolbar__copy {
  flex: 1;
  min-width: 0;
}
.archive-toolbar__title {
  display: block;
  font-size: 28rpx;
  font-weight: 750;
}
.archive-toolbar__desc {
  display: block;
  margin-top: 4rpx;
  font-size: 20rpx;
  line-height: 1.6;
  color: $color-text-secondary;
}
.archive-toolbar__back {
  flex-shrink: 0;
  margin: 0;
  padding: 9rpx 18rpx;
  border: 1px solid $color-border;
  border-radius: 999rpx;
  background: $color-bg-card;
  color: $brand-deep;
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.5;
}
.archive-empty {
  padding: 50rpx 32rpx;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
  text-align: center;
}
.archive-empty__title {
  display: block;
  font-size: 28rpx;
  font-weight: 750;
}
.archive-empty__desc {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.7;
  color: $color-text-secondary;
}
.archive-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 22rpx;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
  & + & {
    margin-top: 12rpx;
  }
}
.archive-row__kind {
  flex-shrink: 0;
  width: 64rpx;
  height: 64rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20rpx;
  font-weight: 750;
  background: $brand-color-light;
  color: $brand-deep;
  &.is-exam {
    background: $color-error-bg;
    color: $color-error;
  }
  &.is-event {
    background: $color-indigo-bg;
    color: $color-indigo;
  }
}
.archive-row__body {
  flex: 1;
  min-width: 0;
}
.archive-row__head {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.archive-row__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1.4;
  color: $color-text-primary;
}
.archive-row__reason {
  flex-shrink: 0;
  padding: 1px 8px;
  border-radius: 999px;
  background: $color-bg-soft;
  color: $color-text-secondary;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.6;
  &.is-completed {
    background: $color-success-bg;
    color: $color-success;
  }
  &.is-expired {
    background: $color-warning-bg;
    color: $color-warning;
  }
}
.archive-row__meta {
  display: block;
  margin-top: 3rpx;
  font-size: 20rpx;
  line-height: 1.6;
  color: $color-text-secondary;
}
.archive-row__arrow {
  color: $color-text-secondary;
  font-size: 30rpx;
}
</style>
