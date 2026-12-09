<template>
  <view
    class="schedule-card"
    :class="'is-' + item.kind"
  >
    <view class="schedule-card__head">
      <text class="schedule-card__kind">{{ kindMeta(item.kind).label }}</text>
      <text
        class="schedule-card__status"
        :class="'is-' + status.state"
      >
        {{ statusText }}
      </text>
      <MapButton
        class="schedule-card__close"
        icon="close"
        label="关闭日程卡"
        :size="16"
        @activate="$emit('close')"
      />
    </view>
    <text class="schedule-card__title">{{ item.title }}</text>
    <view class="schedule-card__meta">
      <MapIcon
        name="calendar"
        :size="14"
      />
      <text>{{ dateText }} · {{ item.timeText }}</text>
    </view>
    <view class="schedule-card__meta">
      <MapIcon
        name="pin"
        :size="14"
      />
      <text>{{ item.locationText || item.place?.name || '未匹配校园地点' }}</text>
    </view>
    <text
      v-if="item.place && item.locationText && item.place.name !== item.locationText"
      class="schedule-card__meta is-plain"
    >
      地图定位：{{ item.place.name }}
    </text>
    <text
      v-if="item.teacher"
      class="schedule-card__meta is-plain"
    >
      教师：{{ item.teacher }}
    </text>
    <view class="schedule-card__actions">
      <MapButton
        class="schedule-card__btn"
        :disabled="!item.place"
        label="查看地点详情"
        @activate="$emit('show-place')"
      >
        查看地点
      </MapButton>
      <MapButton
        class="schedule-card__btn is-primary"
        icon="route"
        color="#fff"
        :disabled="!item.place"
        @activate="$emit('navigate')"
      >
        去这里
      </MapButton>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import MapButton from '@/components/MapButton.vue'
import MapIcon from '@/components/MapIcon.vue'
import { kindMeta, occurrenceStatus } from '@/utils/schedule'
import { formatCountdown, formatDateWithWeekday } from '@/utils/xmuSchedule'

defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  item: { type: Object, required: true },
  now: { type: Date, default: () => new Date() }
})
defineEmits(['close', 'navigate', 'show-place'])

const status = computed(() => occurrenceStatus(props.item, props.now))
const statusText = computed(() => {
  if (status.value.state === 'ongoing') return `进行中 · 还剩 ${status.value.minutesLeft} 分钟`
  if (status.value.state === 'upcoming')
    return `将在 ${formatCountdown(status.value.minutesUntil)}开始`
  return '已结束'
})
const dateText = computed(() => formatDateWithWeekday(props.item.date))
</script>

<style scoped lang="scss">
.schedule-card {
  padding: 14px 16px;
  border-radius: 16px;
  background: #fff;
  border-left: 5px solid $brand-color;
  box-shadow: 0 6px 26px rgba(42, 60, 78, 0.2);
  &.is-exam {
    border-left-color: $color-error;
  }
  &.is-event {
    border-left-color: $color-indigo;
  }
}
.schedule-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.schedule-card__kind {
  padding: 1px 7px;
  border-radius: 999px;
  background: $brand-color-light;
  color: $brand-deep;
  font-size: 10px;
  font-weight: 700;
}
.is-exam .schedule-card__kind {
  background: $color-error-bg;
  color: $color-error;
}
.is-event .schedule-card__kind {
  background: $color-indigo-bg;
  color: $color-indigo;
}
.schedule-card__status {
  font-size: 10px;
  color: $brand-color;
  &.is-ongoing {
    color: $color-success;
    font-weight: 700;
  }
  &.is-ended {
    color: $color-text-secondary;
  }
}
.schedule-card__close {
  margin-left: auto;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: $color-bg-soft;
}
.schedule-card__title {
  display: block;
  margin-top: 7px;
  font-size: 18px;
  font-weight: 750;
  line-height: 1.35;
}
.schedule-card__meta {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 5px;
  font-size: 11px;
  line-height: 1.5;
  color: $color-text-regular;
  &.is-plain {
    display: block;
    margin-left: 19px;
  }
}
.schedule-card__actions {
  display: flex;
  gap: 10px;
  margin-top: 12px;
  align-items: stretch;
}
.schedule-card__btn {
  padding: 8px 12px;
  border: 1px solid $color-border;
  border-radius: 10px;
  font-size: 12px;
  color: $color-text-regular;
  &[disabled] {
    opacity: 0.45;
  }
  &.is-primary {
    flex: 1;
    border-color: $brand-color;
    background: $brand-color;
    color: #fff;
    font-weight: 700;
  }
}
@media (min-width: 900px) {
  .schedule-card__title {
    font-size: 20px;
  }
}
</style>
