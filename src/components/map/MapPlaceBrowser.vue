<template>
  <view class="day-browser">
    <view class="day-browser__head">
      <view class="day-browser__title">
        <text class="day-browser__eyebrow">今日日程</text>
        <text class="day-browser__date">{{ dateLabel }}</text>
      </view>
      <text class="day-browser__clock">{{ clockLabel }}</text>
    </view>
    <view class="day-browser__bar-wrap">
      <view class="day-browser__bar">
        <view
          v-for="mark in hourMarks"
          :key="mark"
          class="day-browser__grid-line"
          :style="{ left: (mark / 24) * 100 + '%' }"
        />
        <button
          v-for="item in laneItems"
          :key="item.id"
          class="plain-button day-browser__event"
          :class="['is-' + item.kind, { 'is-active': item.id === selectedId }]"
          :style="blockStyle(item)"
          :aria-label="item.title + ' ' + (item.timeText || '')"
          @tap.stop="$emit('select', item)"
        >
          <text class="day-browser__event-text">{{ item.title }}</text>
        </button>
        <view
          class="day-browser__now"
          :style="{ left: nowPercent + '%' }"
        />
      </view>
      <view class="day-browser__ticks">
        <text
          class="tick-label"
          v-for="mark in hourMarks"
          :key="'tick-' + mark"
          :style="{ left: (mark / 24) * 100 + '%' }"
        >
          {{ mark }}:00
        </text>
      </view>
    </view>
    <view class="day-browser__foot">
      <view class="day-browser__status">
        <view
          class="day-browser__status-dot"
          :style="{ background: statusColor }"
        />
        <text class="day-browser__status-text">{{ statusText }}</text>
      </view>
      <text
        v-if="items.length"
        class="day-browser__count"
      >
        {{ items.length }} 项
      </text>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { kindMeta, occurrenceStatus } from '@/utils/schedule'
import { dateKey, formatDateWithWeekday } from '@/utils/xmuSchedule'

defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  items: { type: Array, default: () => [] },
  now: { type: Date, default: () => new Date() },
  selectedId: { type: String, default: '' },
  dayLabel: { type: String, default: '' }
})
defineEmits(['select'])

const hourMarks = [0, 6, 12, 18, 24]
const LANES = 2

const clockLabel = computed(() => {
  const date = props.now instanceof Date ? props.now : new Date(props.now)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
})
const dateLabel = computed(
  () => props.dayLabel || formatDateWithWeekday(dateKey(props.now))
)
const nowPercent = computed(() => {
  const date = props.now instanceof Date ? props.now : new Date(props.now)
  const minutes = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60
  return Math.max(0, Math.min(100, (minutes / 1440) * 100))
})

/** 同一时段的日程不超过两条轨道，超出时复用结束最早的那条。 */
const laneItems = computed(() => {
  const laneEnds = Array(LANES).fill(-1)
  return props.items.map((item) => {
    const start = Number.isFinite(item.startMinutes) ? item.startMinutes : 0
    const end = Math.max(
      Number.isFinite(item.endMinutes) ? item.endMinutes : start + 1,
      start + 1
    )
    let lane = laneEnds.findIndex((value) => value <= start)
    if (lane < 0) lane = laneEnds.indexOf(Math.min(...laneEnds))
    laneEnds[lane] = end
    return { ...item, lane }
  })
})

function blockStyle(item) {
  const start = Number.isFinite(item.startMinutes) ? item.startMinutes : 0
  const end = Math.max(
    Number.isFinite(item.endMinutes) ? item.endMinutes : start + 1,
    start + 1
  )
  return {
    left: `${(start / 1440) * 100}%`,
    width: `max(${((end - start) / 1440) * 100}%, 6px)`,
    top: `${3 + item.lane * 17}px`
  }
}

const currentItem = computed(() => {
  const ongoing = props.items.find((item) => occurrenceStatus(item, props.now).state === 'ongoing')
  if (ongoing) return { item: ongoing, state: 'ongoing' }
  const upcoming = props.items.find((item) => occurrenceStatus(item, props.now).state === 'upcoming')
  if (upcoming) return { item: upcoming, state: 'upcoming' }
  return null
})
const statusText = computed(() => {
  if (!currentItem.value) return props.items.length ? '今日日程已结束' : '今日暂无日程'
  const { item, state } = currentItem.value
  if (state === 'ongoing') return `进行中 · ${item.title}`
  const time = item.startTime || (item.allDay ? '全天' : item.timeText || '')
  return `下一项 ${time ? time + ' · ' : ''}${item.title}`
})
const statusColor = computed(() => {
  const item = currentItem.value?.item
  return item ? kindMeta(item.kind).color : '#9aa8b2'
})
</script>

<style scoped lang="scss">
@use './mapPanel.scss';

.day-browser {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 2px 16px 14px;
}
.day-browser__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.day-browser__title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.day-browser__eyebrow {
  font-size: 14px;
  font-weight: 700;
  color: $color-text-primary;
  flex-shrink: 0;
}
.day-browser__date {
  font-size: 11px;
  color: $color-text-secondary;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.day-browser__clock {
  font-size: 18px;
  font-weight: 750;
  line-height: 1;
  color: $brand-color;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
.day-browser__bar-wrap {
  padding-top: 2px;
}
.day-browser__bar {
  position: relative;
  height: 37px;
  border-radius: 9px;
  background: $color-bg-soft;
  overflow: hidden;
}
.day-browser__grid-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: rgba(79, 109, 133, 0.12);
}
.day-browser__event {
  position: absolute;
  box-sizing: border-box;
  height: 14px;
  padding: 0 4px;
  border-radius: 5px;
  background: $brand-color;
  overflow: hidden;
  z-index: 1;
  &.is-class {
    background: #4f6d85;
  }
  &.is-exam {
    background: #9e5b5b;
  }
  &.is-event {
    background: #6e6a86;
  }
  &.is-active {
    box-shadow:
      0 0 0 2px #fff,
      0 0 0 4px rgba(79, 109, 133, 0.35);
    z-index: 3;
  }
}
.day-browser__event-text {
  display: block;
  font-size: 9px;
  line-height: 14px;
  font-weight: 700;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.day-browser__now {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  margin-left: -1px;
  background: $color-warning;
  z-index: 2;
}
.day-browser__ticks {
  position: relative;
  height: 15px;
  margin-top: 2px;
  .tick-label {
    position: absolute;
    top: 0;
    transform: translateX(-50%);
    font-size: 9px;
    color: $color-text-secondary;
    white-space: nowrap;
    &:first-child {
      transform: none;
    }
    &:last-child {
      transform: translateX(-100%);
    }
  }
}
.day-browser__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.day-browser__status {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.day-browser__status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}
.day-browser__status-text {
  font-size: 11px;
  color: $color-text-regular;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.day-browser__count {
  font-size: 10px;
  color: $color-text-secondary;
  flex-shrink: 0;
}
@media (min-width: 900px) {
  .day-browser {
    padding: 16px 16px 18px;
  }
}
</style>
