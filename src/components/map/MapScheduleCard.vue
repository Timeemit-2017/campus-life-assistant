<template>
  <view
    ref="cardRef"
    class="schedule-card"
    :class="['is-' + item.kind, { 'is-collapsed': collapsed }]"
    :role="collapsed ? 'button' : undefined"
    :aria-label="collapsed ? '展开日程：' + item.title : undefined"
    @tap="onCardTap"
  >
    <view
      v-if="collapsed"
      class="schedule-card__compact"
    >
      <view class="schedule-card__compact-top">
        <text class="schedule-card__kind">{{ kindMeta(item.kind).label }}</text>
        <MapIcon
          name="chevron"
          :size="13"
          color="#75838e"
        />
      </view>
      <text class="schedule-card__compact-title">{{ item.title }}</text>
      <view class="schedule-card__compact-foot">
        <text class="schedule-card__compact-time">{{ compactTime }}</text>
        <text
          class="schedule-card__compact-status"
          :class="'is-' + status.state"
        >
          {{ status.label }}
        </text>
      </view>
    </view>
    <view
      v-else
      class="schedule-card__body"
    >
      <view class="schedule-card__head">
        
        <text class="schedule-card__title">{{ item.title }}</text>
        <text class="schedule-card__kind">{{ kindMeta(item.kind).label }}</text>
        <text
          class="schedule-card__status"
          :class="'is-' + status.state"
        >
          {{ statusText }}
        </text>
        <view
          class="schedule-card__close"
          @tap.stop
        >
          <MapButton
            class="schedule-card__close-btn"
            icon="up"
            label="收起日程卡"
            :size="16"
            @activate="$emit('close')"
          />
        </view>
      </view>
      <view class="schedule-card__main">
        <view class="schedule-card__detail">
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
          <!-- <text
            v-if="item.place && item.locationText && item.place.name !== item.locationText"
            class="schedule-card__meta is-plain"
          >
            地图定位：{{ item.place.name }}
          </text> -->
          <text
            v-if="item.teacher"
            class="schedule-card__meta is-plain"
          >
            教师：{{ item.teacher }}
          </text>
        </view>
        
        <view class="schedule-card__buttons">
          <MapButton
            class="schedule-card__btn is-primary"
            :disabled="!item.place"
            label="查看地点详情"
            @activate="$emit('show-place')"
          >
            查看地点
          </MapButton>
          <MapButton
            class="schedule-card__btn schedule-card__btn--complete"
            label="标记日程已完成"
            @activate="$emit('complete')"
          >
            完成
          </MapButton>
        </view>
      </view>
    </view>
    <view class="schedule-card__actions">

      <!-- <MapButton
        class="schedule-card__btn"
        icon="route"
        color="#fff"
        :disabled="!item.place"
        @activate="$emit('navigate')"
      >
        去这里
      </MapButton> -->
    </view>
  </view>
</template>

<script setup>
import { computed, onBeforeUpdate, onUpdated, ref } from 'vue'
import MapButton from '@/components/MapButton.vue'
import MapIcon from '@/components/MapIcon.vue'
import { kindMeta, occurrenceStatus } from '@/utils/schedule'
import { formatCountdown, formatDateWithWeekday } from '@/utils/xmuSchedule'

defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  item: { type: Object, required: true },
  now: { type: Date, default: () => new Date() },
  collapsed: Boolean
})
const emit = defineEmits(['close', 'navigate', 'show-place', 'expand', 'complete'])

const status = computed(() => occurrenceStatus(props.item, props.now))
const statusText = computed(() => {
  if (status.value.state === 'ongoing') return `进行中 · 还剩 ${status.value.minutesLeft} 分钟`
  if (status.value.state === 'upcoming')
    return `将在 ${formatCountdown(status.value.minutesUntil)}开始`
  return '已结束'
})
const compactTime = computed(() => {
  if (props.item.allDay) return '全天'
  if (props.item.startTime) return props.item.startTime
  return String(props.item.timeText || '').split(' ')[0]
})
const dateText = computed(() => formatDateWithWeekday(props.item.date))

function onCardTap() {
  if (props.collapsed) emit('expand')
}

const cardRef = ref(null)
let lastCollapsed = props.collapsed
let fromRect = null
const cardElement = () => cardRef.value?.$el || cardRef.value || null

// 收起/展开时用 FLIP 动画过渡卡片尺寸：先测量旧位置，再反变换回旧大小播放到新大小
onBeforeUpdate(() => {
  if (lastCollapsed === props.collapsed) return
  const el = cardElement()
  if (el?.getBoundingClientRect) fromRect = el.getBoundingClientRect()
})
onUpdated(() => {
  if (!fromRect) {
    lastCollapsed = props.collapsed
    return
  }
  const first = fromRect
  fromRect = null
  lastCollapsed = props.collapsed
  const el = cardElement()
  if (!el?.getBoundingClientRect) return
  const last = el.getBoundingClientRect()
  if (!first.width || !last.width || !first.height || !last.height) return
  const scaleX = first.width / last.width
  const scaleY = first.height / last.height
  el.style.transition = 'none'
  el.style.transformOrigin = 'left top'
  el.style.transform = `translate(${first.left - last.left}px, ${first.top - last.top}px) scale(${scaleX}, ${scaleY})`
  el.style.zIndex = '2'
  requestAnimationFrame(() => {
    el.style.transition = 'transform 0.26s cubic-bezier(0.22, 0.8, 0.28, 1)'
    el.style.transform = 'translate(0, 0) scale(1, 1)'
    let cleaned = false
    const cleanup = () => {
      if (cleaned) return
      cleaned = true
      el.style.transition = ''
      el.style.transform = ''
      el.style.transformOrigin = ''
      el.style.zIndex = ''
      el.removeEventListener('transitionend', cleanup)
    }
    el.addEventListener('transitionend', cleanup)
    setTimeout(cleanup, 400)
  })
})
</script>

<style scoped lang="scss">
.schedule-card {
  box-sizing: border-box;
  pointer-events: auto;
  width: 100%;
  min-height: var(--schedule-card-height, 112px);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 1px 16px 15px;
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
  &.is-collapsed {
    width: auto;
    min-width: var(--schedule-card-collapsed-min-width, 88px);
    max-width: var(--schedule-card-collapsed-max-width, 160px);
    height: var(--schedule-card-height, 112px);
    min-height: 0;
    align-self: flex-start;
    padding: 10px 8px 10px 10px;
    border-left-width: 4px;
    align-items: stretch;
    cursor: pointer;
    overflow: hidden;
  }
}
.schedule-card__compact {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 100%;
  min-width: 0;
  flex: 1;
}
.schedule-card__compact-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.schedule-card__compact-title {
  display: -webkit-box;
  margin-top: 4px;
  font-size: 14px;
  font-weight: 750;
  line-height: 1.3;
  color: $color-text-primary;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  word-break: break-all;
}
.schedule-card__compact-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  margin-top: 4px;
  min-width: 0;
}
.schedule-card__compact-time {
  font-size: 10px;
  line-height: 1.4;
  color: $color-text-regular;
  white-space: nowrap;
}
.schedule-card__compact-status {
  font-size: 9px;
  line-height: 1.4;
  color: $brand-color;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  &.is-ongoing {
    color: $color-success;
    font-weight: 700;
  }
  &.is-ended {
    color: $color-text-secondary;
  }
}
.schedule-card__body {
  flex: 1;
  min-width: 0;
}
.schedule-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.schedule-card__main {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-top: 6px;
}
.schedule-card__detail {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  flex: 1;
  min-width: 0;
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
  flex-shrink: 0;
}
.schedule-card__close-btn {
  width: 100%;
  height: 100%;
}
.schedule-card__title {
  display: block;
  margin-top: 0;
  font-size: 18px;
  font-weight: 750;
  line-height: 1.35;
}
.schedule-card__meta {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.5;
  color: $color-text-regular;
  &:first-child {
    margin-top: 0;
  }
  &.is-plain {
    display: block;
    margin-left: 19px;
  }
}
.schedule-card__actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  flex-shrink: 0;
}
.schedule-card__buttons {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.schedule-card__main .schedule-card__btn {
  /* 视觉补偿：按钮文字基线比左侧详情略高，向下轻移 */
  // margin-top: 2px;
  transform: translateY(3px);
}
.schedule-card__btn--complete {
  border-color: $color-success;
  background: $color-success-bg;
  color: $color-success;
  font-weight: 700;
}
.schedule-card__btn {
  flex-shrink: 0;
  padding: 8px 12px;
  border: 1px solid $color-border;
  border-radius: 10px;
  font-size: 12px;
  color: $color-text-regular;
  
  &[disabled] {
    opacity: 0.45;
  }
  &.is-primary {
    // flex: 1;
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
