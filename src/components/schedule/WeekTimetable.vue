<template>
  <scroll-view
    class="timetable-scroll"
    scroll-x
    :show-scrollbar="false"
  >
    <view
      class="week-grid"
      :class="{ 'is-day': days.length === 1 }"
      :style="gridStyle"
    >
      <view
        class="grid-corner"
        style="grid-column: 1; grid-row: 1"
      >
        <text>节次</text>
      </view>

      <button
        v-for="day in days"
        :key="day.key"
        class="plain-button day-head"
        :class="{ 'is-today': day.isToday, 'is-selected': day.isSelected }"
        :style="{ gridColumn: day.column, gridRow: 1 }"
        :aria-label="'切换到 ' + day.monthDay"
        @tap="$emit('select-date', day.key)"
      >
        <text class="day-head__week">周{{ day.short }}</text>
        <text class="day-head__date">{{ day.shortDate }}</text>
        <text
          v-if="day.holiday"
          class="day-head__holiday"
          :class="{ 'is-work': !day.holiday.off }"
        >
          {{ day.holiday.off ? '休' : '班' }}
        </text>
        <text
          v-if="day.count"
          class="day-head__count"
          :class="{ 'has-exam': day.examCount > 0 }"
        >
          {{ day.count }}
        </text>
      </button>

      <view
        v-for="period in periodRows"
        :key="'p' + period.index"
        class="period-head"
        :style="{ gridColumn: 1, gridRow: period.row }"
      >
        <text class="period-head__index">{{ period.index }}</text>
        <text class="period-head__time">{{ period.start }}</text>
      </view>

      <view
        v-for="cell in cells"
        :key="cell.key"
        class="grid-cell"
        :class="{ 'is-today': cell.isToday, 'is-selected': cell.isSelected }"
        :style="{ gridColumn: cell.column, gridRow: cell.row }"
        @tap="$emit('select-date', cell.date)"
      />

      <button
        v-for="block in blocks"
        :key="block.id + block.date"
        class="plain-button class-block"
        :class="{ 'is-ongoing': block.status.state === 'ongoing', 'is-ended': block.status.state === 'ended', 'is-shifted': block.shifted }"
        :style="block.style"
        :aria-label="block.title + ' ' + block.timeText"
        @tap.stop="selectBlock(block)"
      >
        <text class="class-block__title">{{ block.title }}</text>
        <text
          v-if="block.rowSpan > 1"
          class="class-block__place"
        >
          {{ block.locationText || block.place?.name || '未定位' }}
        </text>
        <text class="class-block__time">
          {{ block.startTime }}-{{ block.endTime }}<text v-if="block.status.state === 'ongoing'"> · 进行中</text>
        </text>
      </button>

      <view
        v-if="!blocks.length"
        class="week-empty"
      >
        <view class="empty-copy">
          <text class="empty-title">{{ emptyTitle }}</text>
          <text class="empty-hint">{{ emptySubtitle }}</text>
        </view>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { computed } from 'vue'
import { dateKey, formatMonthDay, isoWeekday, parseDateKey } from '@/utils/xmuSchedule'
import { occurrenceStatus } from '@/utils/schedule'
import { holidayFor } from '@/utils/holidays'

const props = defineProps({
  dates: { type: Array, required: true },
  periods: { type: Array, required: true },
  occurrences: { type: Array, default: () => [] },
  mode: { type: String, default: 'week' },
  selectedDate: { type: String, default: '' },
  now: { type: Date, default: () => new Date() }
})
const emit = defineEmits(['select-date', 'select-entry'])

const COURSE_TONES = [
  { color: '#4f6d85', bg: '#e4ecf2' },
  { color: '#5a7a70', bg: '#dce7e3' },
  { color: '#786b8a', bg: '#e5e1ec' },
  { color: '#8a6b52', bg: '#eae1d8' },
  { color: '#6e6a86', bg: '#e3e1ec' },
  { color: '#9e5b5b', bg: '#efe1e1' }
]

function courseTone(title) {
  let hash = 0
  for (const char of String(title || '')) hash = (hash + char.codePointAt(0)) % 9973
  return COURSE_TONES[hash % COURSE_TONES.length]
}

const todayKey = computed(() => dateKey(props.now))
const days = computed(() =>
  props.dates.map((key, index) => {
    const weekday = isoWeekday(key)
    const date = parseDateKey(key)
    return {
      key,
      weekday,
      column: index + 2,
      short: ['一', '二', '三', '四', '五', '六', '日'][weekday - 1],
      shortDate: date ? `${date.getMonth() + 1}/${date.getDate()}` : '',
      monthDay: formatMonthDay(key),
      isToday: key === todayKey.value,
      isSelected: key === props.selectedDate,
      count: props.occurrences.filter((item) => item.date === key).length,
      examCount: props.occurrences.filter((item) => item.date === key && item.kind === 'exam').length,
      holiday: holidayFor(key)
    }
  })
)
const columnByDate = computed(() => new Map(days.value.map((day) => [day.key, day.column])))
const emptyTitle = computed(() => {
  if (props.mode === 'term') return '本学期暂无课程'
  if (props.mode === 'day') return '这一天暂无课程'
  return '本周暂无课程'
})
const emptySubtitle = computed(() => {
  if (props.mode === 'term') return '新增或导入课程后会显示在这里'
  if (props.mode === 'day') return '可切换本周课表查看更多安排'
  return props.occurrences.some(item => item.kind !== 'class')
    ? '下滑查看本周考试与活动'
    : '点右下角的「＋」添加课程'
})

const periodRows = computed(() =>
  props.periods.map((period, index) => ({ ...period, row: index + 2 }))
)

const rowFor = (periodIndex) => {
  const index = props.periods.findIndex((period) => period.index === periodIndex)
  return (index < 0 ? 0 : index) + 2
}

const blocks = computed(() =>
  props.occurrences
    .filter((item) => item.kind === 'class' && columnByDate.value.has(item.date))
    .map((item) => {
      const startRow = rowFor(item.startPeriod)
      const endRow = rowFor(item.endPeriod)
      const rowSpan = Math.max(1, endRow - startRow + 1)
      const tone = courseTone(item.title)
      return {
        ...item,
        rowSpan,
        status: occurrenceStatus(item, props.now),
        style: {
          gridColumn: columnByDate.value.get(item.date),
          gridRow: `${startRow} / span ${rowSpan}`,
          backgroundColor: tone.bg,
          color: tone.color
        }
      }
    })
)


const cells = computed(() =>
  periodRows.value.flatMap((period) =>
    days.value.map((day) => ({
      key: `${day.key}-${period.index}`,
      date: day.key,
      column: day.column,
      row: period.row,
      isToday: day.isToday,
      isSelected: day.isSelected
    }))
  )
)

const gridStyle = computed(() => ({
  gridTemplateRows: `48px repeat(${periodRows.value.length}, 58px)`
}))

function selectBlock(block) {
  emit('select-date', block.date)
  emit('select-entry', block)
}
</script>

<style scoped lang="scss">
.timetable-scroll {
  width: 100%;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
}
.week-grid {
  position: relative;
  display: grid;
  grid-template-columns: 56px repeat(7, minmax(0, 1fr));
  overflow: hidden;
  border-radius: $radius-base;
  &.is-day {
    grid-template-columns: 56px minmax(0, 1fr);
  }
}
.grid-corner,
.day-head,
.period-head {
  background: $color-bg-soft;
  border-bottom: 1px solid $color-border;
  border-left: 1px solid $color-border;
}
.grid-corner {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: $color-text-secondary;
}
.day-head {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  color: $color-text-regular;
  &.is-today {
    background: $brand-color-light;
    color: $brand-deep;
  }
  &.is-selected {
    box-shadow: inset 0 -3px 0 $brand-color;
  }
}
.day-head__week {
  font-size: 11px;
  font-weight: 700;
}
.day-head__date {
  font-size: 10px;
  color: $color-text-secondary;
}
.day-head__holiday {
  position: absolute;
  right: 4px;
  bottom: 2px;
  padding: 0 2px;
  border-radius: 3px;
  background: $color-error;
  color: #fff;
  font-size: 8px;
  line-height: 1.4;
  &.is-work {
    background: $color-warning;
  }
}
.day-head__count {
  position: absolute;
  top: 3px;
  right: 5px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 999px;
  background: $brand-color;
  color: #fff;
  font-size: 9px;
  line-height: 14px;
  text-align: center;
  box-sizing: border-box;
  &.has-exam {
    background: $color-error;
  }
}
.period-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  border-left: 0;
}
.period-head__index {
  font-size: 12px;
  font-weight: 700;
  color: $color-text-regular;
}
.period-head__time {
  font-size: 9px;
  color: $color-text-secondary;
}
.grid-cell {
  border-top: 1px solid $color-border;
  border-left: 1px solid $color-border;
  background: $color-bg-card;
  &.is-today {
    background: $color-bg-soft;
  }
  &.is-selected {
    background: $brand-color-light;
  }
}
.class-block {
  position: relative;
  z-index: 2;
  margin: 3px;
  padding: 5px 6px;
  border-left: 3px solid currentColor;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 1px;
  text-align: left;
  overflow: hidden;
  line-height: 1.35;
  transition: transform 0.15s;
}
.class-block:active {
  transform: scale(0.98);
}
.class-block__title {
  font-size: 11px;
  font-weight: 700;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.class-block__place {
  font-size: 10px;
  color: #39495a;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.3;
}
.class-block__time {
  font-size: 10px;
  color: #39495a;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.class-block.is-shifted {
  border-left-style: dashed;
}
.class-block.is-ended {
  opacity: 0.84;
}
.class-block.is-ongoing {
  box-shadow: 0 0 0 2px $color-bg-card, 0 0 0 4px $brand-color;
  animation: schedule-pulse 1.8s ease-in-out infinite;
  @media (prefers-reduced-motion: reduce) { animation: none; }
}
.week-empty {
  position: absolute;
  top: 48px;
  left: 56px;
  right: 0;
  max-height: 36vh;
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  text-align: center;
}
.empty-copy {
  padding: 12px 18px;
  border-radius: 14px;
  border: 1px solid $color-border;
  background: $color-bg-card;
  box-shadow: $shadow-card;
}
.empty-title {
  display: block;
  color: $brand-deep;
  font-size: 14px;
  font-weight: 700;
}
.empty-hint {
  display: block;
  margin-top: 3px;
  color: $color-text-regular;
  font-size: 12px;
}
@media (max-width: 600px) {
  .week-grid {
    grid-template-columns: 32px repeat(7, minmax(0, 1fr));
    &.is-day {
      grid-template-columns: 32px minmax(0, 1fr);
    }
  }
  .grid-corner {
    font-size: 9px;
  }
  .day-head {
    gap: 0;
  }
  .day-head__week {
    font-size: 10px;
  }
  .day-head__date {
    font-size: 9px;
  }
  .day-head__holiday {
    right: 1px;
    bottom: 1px;
    padding: 0 1px;
    font-size: 7px;
  }
  .day-head__count {
    top: 2px;
    right: 2px;
    min-width: 12px;
    height: 12px;
    padding: 0 2px;
    font-size: 8px;
    line-height: 12px;
  }
  .period-head__index {
    font-size: 10px;
  }
  .period-head__time {
    font-size: 8px;
  }
  .class-block {
    margin: 2px;
    padding: 4px 3px;
    border-left-width: 2px;
    border-radius: 6px;
  }
  .class-block__title {
    font-size: 10px;
    line-height: 1.25;
  }
  .class-block__place,
  .class-block__time {
    font-size: 8px;
  }
  .week-empty {
    left: 32px;
  }
}
@keyframes schedule-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 2px $color-bg-card, 0 0 0 4px rgba(79, 109, 133, 0.28);
  }
  50% {
    box-shadow: 0 0 0 2px $color-bg-card, 0 0 0 5px rgba(79, 109, 133, 0.5);
  }
}
</style>
