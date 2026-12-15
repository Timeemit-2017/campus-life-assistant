<template>
  <view>
    <view class="list-toolbar">
      <text class="list-toolbar__title">全部课程与日程</text>
      <view class="list-toolbar__actions">
        <button
          class="list-toolbar__btn"
          @tap="$emit('import')"
        >
          导入
        </button>
        <button
          class="list-toolbar__btn"
          @tap="$emit('sample')"
        >
          填入示例
        </button>
        <button
          class="list-toolbar__btn is-primary"
          @tap="$emit('add')"
        >
          + 新增
        </button>
      </view>
    </view>

    <view
      v-if="!entries.length"
      class="list-empty"
    >
      <text class="list-empty__title">还没有任何日程</text>
      <text class="list-empty__desc">可以手动新增课程，或先填入一套示例课表体验地图联动。</text>
      <view class="list-empty__actions">
        <button
          class="list-empty__btn"
          @tap="$emit('add')"
        >
          新增日程
        </button>
        <button
          class="list-empty__btn is-primary"
          @tap="$emit('sample')"
        >
          填入示例
        </button>
      </view>
    </view>

    <view
      v-for="entry in sortedEntries"
      :key="entry.id"
      class="entry-row"
      @tap="$emit('edit', entry)"
    >
      <text
        class="entry-row__kind"
        :class="'is-' + entry.kind"
      >
        {{ kindMeta(entry.kind).label }}
      </text>
      <view class="entry-row__body">
        <text class="entry-row__title">{{ entry.archived ? '已归档 · ' : '' }}{{ entry.title }}</text>
        <text class="entry-row__meta">{{ entrySummary(entry) }}</text>
      </view>
      <text class="entry-row__arrow">›</text>
    </view>

    <view
      v-if="conflicts.length"
      class="conflict-panel"
    >
      <text class="conflict-panel__title">课程冲突</text>
      <text
        v-for="conflict in conflicts"
        :key="conflict.aId + conflict.bId"
        class="conflict-panel__item"
      >
        {{ conflict.aTitle }} / {{ conflict.bTitle }} · 周{{ weekdayShort[conflict.weekday - 1] }} {{ conflict.periodText }}
      </text>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { WEEKDAY_SHORT as weekdayShort, periodWindow } from '@/utils/xmuSchedule'
import { kindMeta, weekdayLabel, weeksToText } from '@/utils/schedule'

const props = defineProps({ entries: Array, conflicts: Array, settings: Object })
defineEmits(['import', 'sample', 'add', 'edit'])

const sortedEntries = computed(() => {
  const order = { class: 0, exam: 1, event: 2 }
  return [...props.entries].sort((a, b) => {
    if (Boolean(a.archived) !== Boolean(b.archived)) return a.archived ? 1 : -1
    if (order[a.kind] !== order[b.kind]) return order[a.kind] - order[b.kind]
    if (a.kind === 'class')
      return a.weekday - b.weekday || a.startPeriod - b.startPeriod || a.title.localeCompare(b.title, 'zh-CN')
    return (
      String(a.date).localeCompare(String(b.date)) ||
      String(a.startTime).localeCompare(String(b.startTime))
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
.list-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: $space-base;
}
.list-toolbar__title {
  font-size: 28rpx;
  font-weight: 750;
}
.list-toolbar__actions {
  display: flex;
  gap: 10rpx;
}
.list-toolbar__btn {
  padding: 9rpx 16rpx;
  border: 1px solid $color-border;
  border-radius: 999rpx;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 20rpx;
  &.is-primary {
    border-color: $brand-color;
    background: $brand-color;
    color: #fff;
    font-weight: 700;
  }
}
.list-empty {
  padding: 50rpx 32rpx;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
  text-align: center;
}
.list-empty__title {
  display: block;
  font-size: 28rpx;
  font-weight: 750;
}
.list-empty__desc {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.7;
  color: $color-text-secondary;
}
.list-empty__actions {
  display: flex;
  justify-content: center;
  gap: 14rpx;
  margin-top: 22rpx;
}
.list-empty__btn {
  padding: 12rpx 24rpx;
  border: 1px solid $color-border;
  border-radius: 999rpx;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 22rpx;
  &.is-primary {
    border-color: $brand-color;
    background: $brand-color;
    color: #fff;
    font-weight: 700;
  }
}
.entry-row {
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
.entry-row__kind {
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
.entry-row__body {
  flex: 1;
  min-width: 0;
}
.entry-row__title {
  display: block;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1.4;
}
.entry-row__meta {
  display: block;
  margin-top: 3rpx;
  font-size: 20rpx;
  line-height: 1.6;
  color: $color-text-secondary;
}
.entry-row__arrow {
  color: $color-text-secondary;
  font-size: 30rpx;
}
.conflict-panel {
  margin-top: $space-base;
  padding: 20rpx 22rpx;
  border-radius: $radius-base;
  background: $color-warning-bg;
  color: $color-warning;
}
.conflict-panel__title {
  display: block;
  font-size: 24rpx;
  font-weight: 750;
  margin-bottom: 6rpx;
}
.conflict-panel__item {
  display: block;
  font-size: 20rpx;
  line-height: 1.8;
}
</style>
