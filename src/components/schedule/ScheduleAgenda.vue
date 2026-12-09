<template>
  <view class="agenda">
    <view class="agenda-head">
      <view class="agenda-head__copy">
        <text class="agenda-head__eyebrow">DAY PLAN</text>
        <text class="agenda-head__title">{{ label }}</text>
      </view>
      <view class="agenda-head__actions">
        <button
          class="plain-button agenda-head__shift"
          @tap="$emit('shift-day')"
        >
          调课
        </button>
        <button
          class="plain-button agenda-head__add"
          @tap="$emit('add')"
        >
          + 新增
        </button>
      </view>
    </view>

    <view
      v-if="!items.length"
      class="agenda-empty"
    >
      <text class="agenda-empty__title">这一天还没有安排</text>
      <text class="agenda-empty__desc">新增课程、考试或活动后，可直接在地图上查看并导航。</text>
      <button
        class="agenda-empty__btn"
        @tap="$emit('add')"
      >
        添加日程
      </button>
    </view>

    <view
      v-for="item in items"
      :key="item.id + item.date"
      class="agenda-item"
      :class="[`is-${item.kind}`, 'is-' + statusOf(item).state]"
      @tap="$emit('edit', item)"
    >
      <view class="agenda-item__time">
        <text class="agenda-item__start">{{ item.startTime }}</text>
        <text class="agenda-item__end">{{ item.endTime }}</text>
      </view>
      <view class="agenda-item__body">
        <view class="agenda-item__head">
          <text class="agenda-item__kind">{{ kindMeta(item.kind).label }}</text>
          <text v-if="item.shifted" class="agenda-item__shifted">调课</text>
          <text class="agenda-item__status">{{ statusText(item) }}</text>
        </view>
        <text class="agenda-item__title">{{ item.title }}</text>
        <text class="agenda-item__meta">
          {{ item.timeText }} · {{ item.locationText || item.place?.name || '未定位地点' }}
        </text>
        <text
          v-if="item.teacher"
          class="agenda-item__meta"
        >
          教师：{{ item.teacher }}
        </text>
        <text
          v-if="item.note"
          class="agenda-item__note"
        >
          {{ item.note }}
        </text>
        <view class="agenda-item__actions">
          <button
            v-if="item.kind === 'class'"
            class="agenda-action"
            @tap.stop="$emit('shift', item)"
          >
            调课
          </button>
          <button
            class="agenda-action"
            @tap.stop="$emit('edit', item)"
          >
            编辑
          </button>
          <button
            class="agenda-action"
            :disabled="!item.place"
            @tap.stop="$emit('map', item)"
          >
            地图
          </button>
          <button
            class="agenda-action is-primary"
            :disabled="!item.place"
            @tap.stop="$emit('navigate', item)"
          >
            去这里
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { formatCountdown } from '@/utils/xmuSchedule'
import { kindMeta, occurrenceStatus } from '@/utils/schedule'

const props = defineProps({
  label: { type: String, default: '' },
  items: { type: Array, default: () => [] },
  now: { type: Date, default: () => new Date() }
})
defineEmits(['add', 'edit', 'map', 'navigate', 'shift', 'shift-day'])

function statusOf(item) {
  return item.status || occurrenceStatus(item, props.now)
}
function statusText(item) {
  const status = statusOf(item)
  if (status.state === 'ongoing') return `进行中 · 还剩 ${status.minutesLeft} 分钟`
  if (status.state === 'upcoming') return `将在 ${formatCountdown(status.minutesUntil)}开始`
  return '已结束'
}
</script>

<style scoped lang="scss">
.agenda {
  margin-top: $space-lg;
}
.agenda-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.agenda-head__eyebrow {
  display: block;
  font-size: 10px;
  letter-spacing: 2px;
  font-weight: 700;
  color: $brand-color;
}
.agenda-head__title {
  display: block;
  margin-top: 3px;
  font-size: 18px;
  font-weight: 750;
}
.agenda-head__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.agenda-head__shift {
  padding: 7px 12px;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 12px;
  font-weight: 700;
}
.agenda-head__add {
  padding: 7px 13px;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-card;
  color: $brand-color;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}
.agenda-empty {
  padding: 26px 20px;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
  text-align: center;
}
.agenda-empty__title {
  display: block;
  font-size: 15px;
  font-weight: 700;
}
.agenda-empty__desc {
  display: block;
  margin-top: 5px;
  font-size: 12px;
  line-height: 1.7;
  color: $color-text-secondary;
}
.agenda-empty__btn {
  margin-top: 14px;
  padding: 9px 18px;
  border-radius: 999px;
  background: $brand-color;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}
.agenda-item {
  display: flex;
  gap: 12px;
  padding: 14px;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
  border-left: 4px solid $brand-color;
  & + & {
    margin-top: 10px;
  }
  &.is-exam {
    border-left-color: $color-error;
  }
  &.is-event {
    border-left-color: $color-indigo;
  }
  &.is-ongoing {
    background: #f4f9fc;
    box-shadow: 0 0 0 2px rgba(79, 109, 133, 0.16), $shadow-card;
  }
  &.is-ended {
    opacity: 0.6;
  }
}
.agenda-item__time {
  flex-shrink: 0;
  width: 52px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding-top: 1px;
}
.agenda-item__start {
  font-size: 14px;
  font-weight: 750;
  color: $color-text-primary;
}
.agenda-item__end {
  font-size: 10px;
  color: $color-text-secondary;
}
.agenda-item__body {
  flex: 1;
  min-width: 0;
}
.agenda-item__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.agenda-item__kind {
  padding: 1px 7px;
  border-radius: 999px;
  background: $brand-color-light;
  color: $brand-deep;
  font-size: 10px;
  font-weight: 700;
}
.agenda-item__shifted {
  padding: 1px 6px;
  border-radius: 999px;
  background: $color-warning-bg;
  color: $color-warning;
  font-size: 9px;
  font-weight: 700;
}
.is-exam .agenda-item__kind {
  background: $color-error-bg;
  color: $color-error;
}
.is-event .agenda-item__kind {
  background: $color-indigo-bg;
  color: $color-indigo;
}
.agenda-item__status {
  font-size: 10px;
  color: $brand-color;
}
.agenda-item__title {
  display: block;
  margin-top: 4px;
  font-size: 15px;
  font-weight: 750;
  line-height: 1.4;
}
.agenda-item__meta {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  line-height: 1.6;
  color: $color-text-regular;
}
.agenda-item__note {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.6;
  color: $color-text-secondary;
}
.agenda-item__actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.agenda-action {
  padding: 5px 12px;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 11px;
  line-height: 1.5;
  &[disabled] {
    opacity: 0.45;
  }
  &.is-primary {
    border-color: $brand-color;
    background: $brand-color;
    color: #fff;
    font-weight: 700;
  }
}
</style>
