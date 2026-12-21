<template>
  <view class="timeline">
    <view class="summary">
      <MapButton class="summary-item" :icon="expanded ? 'chevron' : 'calendar'" :size="16" @activate="$emit('toggle')">
        {{ date.slice(5).replace('-', '/') }} · 周{{ weekdays[dates.indexOf(date)] }}
        {{ period ? '第' + period + '节' : '全天' }}
      </MapButton>
      <picker class="summary-item" mode="selector" :range="labels" :value="kinds.indexOf(kind)" @change="$emit('kind', kinds[$event.detail.value])">
        <view class="kind">{{ labels[kinds.indexOf(kind)] }} ▾</view>
      </picker>
      <MapButton v-if="expanded" class="summary-item" label="上周" icon="back" :size="16" @activate="$emit('week', -1)" />
      <MapButton v-if="expanded" class="summary-item" @activate="$emit('today')">今天</MapButton>
      <MapButton v-if="expanded" label="下周" class="next summary-item" icon="back" :size="16" @activate="$emit('week', 1)" />
    </view>
    <template v-if="expanded">
      <view class="days">
        <button
          class="timeline-btn"
          v-for="(day, i) in dates" :key="day" :class="{ selected: day === date, exam: exams.includes(day) }"
          @tap="$emit('date', day)"
        >
          {{ weekdays[i] }} {{ day.slice(-2) }}
        </button>
      </view>
      <view class="periods">
        <button class="timeline-btn" :class="{ selected: !period }" @tap="$emit('period', 0)">全天</button>
        <button
          class="timeline-btn"
          v-for="slot in periods" :key="slot.index" :class="{ selected: slot.index === period }"
          @tap="$emit('period', slot.index)"
        >第{{ slot.index }}节 · {{ slot.start }}</button>
      </view>
    </template>
  </view>
</template>

<script setup>
import MapButton from '@/components/MapButton.vue'
import { WEEKDAY_SHORT as weekdays } from '@/utils/xmuSchedule'

defineProps({
  date: String, dates: Array, periods: Array, period: Number, kind: String, exams: Array,
  expanded: Boolean
})
defineEmits(['date', 'week', 'today', 'period', 'kind', 'toggle'])
const kinds = ['', 'class', 'exam', 'event']
const labels = ['全部', '课程', '考试', '活动']
</script>

<style scoped lang="scss">
.timeline {
  width: fit-content;
  max-width: 100%;
  margin: auto;
  background: $color-bg-card;
  border-radius: 15px;
  padding: 4px 8px;
  color: $brand-deep;
  font-weight: 600;
  font-size: 12px;
  box-sizing: border-box;
  box-shadow: 0 4px 18px rgba(27, 63, 104, .18);
  pointer-events: auto;
}
.summary, .days { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
.summary > .summary-item { min-height: 32px; display: flex; align-items: center; padding: 0 4px; }
.next { transform: rotate(180deg); }
.kind { color: $brand-deep; }
.days { border-top: 1px solid $color-border; padding: 4px 0; }
.timeline-btn { font-size: 12px; background: transparent; padding: 7px 3px; border-radius: 8px; color: inherit; }
.timeline-btn::after { border: 0; }
.days .timeline-btn { flex: 1; }
.exam { color: $color-error; box-shadow: inset 0 -2px $color-error; }
.periods {
  width: 430px;
  max-width: 100%;
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: thin;
}
.periods .timeline-btn { display: inline-block; padding: 6px 10px; margin-right: 3px; }
.selected { background: $brand-color; color: white; }
</style>
