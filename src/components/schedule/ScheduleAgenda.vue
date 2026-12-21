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
      :key="item.id + item.date + (item.shiftId || '')"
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
            v-if="isShiftSource(item)"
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
            :class="{ 'is-disabled': !item.place }"
            class="agenda-action"
            :disabled="!item.place"
            @tap.stop="$emit('map', item)"
          >
            地图
          </button>
          <button
            :class="{ 'is-disabled': !item.place }"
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
import { isShiftSource, kindMeta, occurrenceStatus } from '@/utils/schedule'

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

<style scoped lang="scss" src="./ScheduleAgenda.scss"></style>
