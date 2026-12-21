<template>
  <view
    class="next-card"
  >
    <view class="next-card__head">
      <text class="next-card__eyebrow">下一项 · {{ kindMeta(nextItem.kind).label }}</text>
      <text
        class="next-card__status"
        :class="'is-' + nextStatus.state"
      >
        {{ nextStatusText }}
      </text>
    </view>
    <text class="next-card__title">{{ nextItem.title }}</text>
    <text class="next-card__meta">
      {{ formatDateWithWeekday(nextItem.date) }} · {{ nextItem.timeText }}
    </text>
    <text class="next-card__meta">
      {{ nextItem.place?.name || nextItem.locationText || '未定位地点' }}
    </text>
    <view class="next-card__actions">
      <button
        class="next-card__btn"
        @tap="$emit('edit', nextItem)"
      >
        编辑
      </button>
      <button
        :class="{ 'is-disabled': !nextItem.place || travelLoading }"
        class="next-card__btn"
        :disabled="!nextItem.place || travelLoading"
        @tap="estimateTravel"
      >
        {{ travelLoading ? '定位中…' : '出行建议' }}
      </button>
      <button
        :class="{ 'is-disabled': !nextItem.place }"
        class="next-card__btn"
        :disabled="!nextItem.place"
        @tap="$emit('map', nextItem)"
      >
        地图查看
      </button>
      <button
        :class="{ 'is-disabled': !nextItem.place }"
        class="next-card__btn is-primary"
        :disabled="!nextItem.place"
        @tap="$emit('navigate', nextItem)"
      >
        去这里
      </button>
    </view>
    <view
      v-if="travelAdvice"
      class="next-card__travel"
    >
      <text class="next-card__travel-main">{{ travelAdvice.byRoad ? '校园路网' : '直线估算' }} · 约 {{ travelAdvice.meters }} 米 · 步行约 {{ travelAdvice.minutes }} 分钟</text>
      <text
        class="next-card__travel-status"
        :class="{ 'is-urgent': travelAdvice.urgent }"
      >
        {{ travelAdvice.urgent ? '建议现在出发' : '时间较充足' }}
      </text>
      <text class="next-card__travel-note">预计用时仅供参考，请以实际路况为准</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { formatCountdown, formatDateWithWeekday } from '@/utils/xmuSchedule'
import { kindMeta, occurrenceStatus } from '@/utils/schedule'
import { CAMPUS_META } from '@/utils/xmuMapData'
import { updateTravelPosition, travelAdvice as estimateWalk } from '@/utils/travelAdvice'

const props = defineProps({ nextItem: Object, now: Date })
defineEmits(['edit', 'map', 'navigate'])

const travelAdvice = ref(null)
const travelLoading = ref(false)
const nextStatus = computed(() =>
  props.nextItem ? props.nextItem.status || occurrenceStatus(props.nextItem, props.now) : null
)
const nextStatusText = computed(() => {
  const status = nextStatus.value
  if (!status) return ''
  if (status.state === 'ongoing') return `进行中 · 还剩 ${status.minutesLeft} 分钟`
  if (status.state === 'upcoming') return `将在 ${formatCountdown(status.minutesUntil)}开始`
  return '已结束'
})

function estimateTravel() {
  const item = props.nextItem
  if (!item?.place) {
    uni.showToast({ title: '该日程未匹配到校园地点', icon: 'none' })
    return
  }
  if (travelLoading.value) return
  travelLoading.value = true
  uni.getLocation({
    type: 'gcj02',
    success: async (result) => {
      const point = { lat: result.latitude, lng: result.longitude }
      updateTravelPosition(point)
      const estimate = await estimateWalk(point, item.place, CAMPUS_META[item.place.campus],
        nextStatus.value?.minutesUntil)
      if (props.nextItem.id !== item.id || props.nextItem.date !== item.date) return
      if (!estimate) {
        uni.showToast({ title: '距离估算失败', icon: 'none' })
        return
      }
      travelAdvice.value = { ...estimate, title: item.title }
    },
    fail: () => {
      uni.showToast({ title: '定位失败，请检查定位权限', icon: 'none' })
    },
    complete: () => {
      travelLoading.value = false
    }
  })
}

watch([() => props.nextItem.id, () => props.nextItem.date, () => props.nextItem.placeId], () => {
  travelAdvice.value = null
})
</script>

<style scoped lang="scss">
.next-card {
  margin-bottom: $space-lg;
  padding: 26rpx 28rpx;
  border-radius: $radius-lg;
  background: $color-bg-card;
  box-shadow: $shadow-card;
  border-left: 8rpx solid $brand-color;
}
.next-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.next-card__eyebrow {
  font-size: 19rpx;
  letter-spacing: 0;
  font-weight: 700;
  color: $brand-deep;
}
.next-card__status {
  font-size: 20rpx;
  font-weight: 700;
  color: $brand-deep;
  &.is-ongoing {
    color: $color-success;
  }
  &.is-ended {
    color: $color-text-secondary;
  }
}
.next-card__title {
  display: block;
  margin-top: 10rpx;
  font-size: 36rpx;
  font-weight: 750;
  line-height: 1.35;
}
.next-card__meta {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: $color-text-regular;
}
.next-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 18rpx;
}
.next-card__btn {
  padding: 10rpx 20rpx;
  border: 1px solid $color-border;
  border-radius: 999rpx;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 22rpx;
  line-height: 1.5;
  &.is-disabled {
    opacity: 0.45;
  }
  &.is-primary {
    margin-left: auto;
    border-color: $brand-color;
    background: $brand-color;
    color: #fff;
    font-weight: 700;
  }
}
.next-card__travel {
  margin-top: 14rpx;
  padding: 14rpx 16rpx;
  border-radius: $radius-sm;
  background: $brand-color-light;
}
.next-card__travel-main {
  display: block;
  font-size: 21rpx;
  color: $brand-deep;
}
.next-card__travel-status {
  display: block;
  margin-top: 3rpx;
  font-size: 22rpx;
  font-weight: 750;
  color: $color-success;
  &.is-urgent {
    color: $color-error;
  }
}
.next-card__travel-note {
  display: block;
  margin-top: 3rpx;
  font-size: 18rpx;
  color: $color-text-secondary;
}
</style>
