<template>
  <view
    class="shift-mask"
    @tap.self="$emit('close')"
  >
    <view class="shift-sheet">
      <view class="shift-head">
        <view>
          <text class="shift-head__eyebrow">RESCHEDULE</text>
          <text class="shift-head__title">调课 / 复制课程</text>
        </view>
        <button
          class="plain-button shift-head__close"
          aria-label="关闭调课面板"
          @tap="$emit('close')"
        >
          ×
        </button>
      </view>

      <scroll-view
        class="shift-body"
        scroll-y
      >
        <view class="shift-source">
          <text class="shift-source__label">源日期</text>
          <text class="shift-source__value">{{ formatDateWithWeekday(sourceDate) }}</text>
          <text class="shift-source__meta">{{ classItems.length }} 门课程</text>
        </view>

        <view class="shift-mode">
          <button
            class="shift-mode__item"
            :class="{ 'is-active': mode === 'copy' }"
            @tap="mode = 'copy'"
          >
            复制
          </button>
          <button
            class="shift-mode__item"
            :class="{ 'is-active': mode === 'move' }"
            @tap="mode = 'move'"
          >
            移动
          </button>
        </view>
        <text class="shift-hint">
          {{ mode === 'copy' ? '保留源日期课程，同时在目标日期增加一份。' : '隐藏源日期选中课程，并移动到目标日期。' }}
        </text>

        <view class="shift-target">
          <text class="shift-source__label">目标日期</text>
          <picker
            mode="date"
            :value="targetDate"
            @change="targetDate = $event.detail.value"
          >
            <view class="shift-target__picker">{{ formatDateWithWeekday(targetDate) }} ▾</view>
          </picker>
          <text
            v-if="targetHoliday"
            class="shift-target__holiday"
            :class="{ 'is-work': !targetHoliday.off }"
          >
            {{ targetHoliday.off ? targetHoliday.name + ' · 放假' : targetHoliday.name + ' · 调休上班' }}
          </text>
        </view>

        <view class="shift-list-head">
          <text class="shift-list-head__title">选择课程</text>
          <view class="shift-list-head__actions">
            <button
              class="shift-link"
              @tap="selectAll"
            >
              全选
            </button>
            <button
              class="shift-link"
              @tap="clearAll"
            >
              全不选
            </button>
          </view>
        </view>

        <view
          v-if="!classItems.length"
          class="shift-empty"
        >
          当天没有可调课程
        </view>
        <button
          v-for="item in classItems"
          :key="item.id"
          class="shift-row"
          :class="{ 'is-checked': selected.includes(item.id) }"
          @tap="toggle(item.id)"
        >
          <view class="shift-check">
            <text v-if="selected.includes(item.id)">✓</text>
          </view>
          <view class="shift-row__main">
            <text class="shift-row__title">{{ item.title }}</text>
            <text class="shift-row__meta">{{ item.timeText }} · {{ item.locationText || item.place?.name || '未定位' }}</text>
          </view>
        </button>

        <view
          v-if="recentShifts.length"
          class="shift-history"
        >
          <text class="shift-history__title">已有调课记录</text>
          <view
            v-for="shift in recentShifts"
            :key="shift.id"
            class="shift-history__row"
          >
            <view class="shift-history__main">
              <text class="shift-history__desc">{{ shiftSummary(shift) }}</text>
              <text class="shift-history__meta">{{ formatDateWithWeekday(shift.sourceDate) }} → {{ formatDateWithWeekday(shift.targetDate) }}</text>
            </view>
            <button
              class="shift-history__remove"
              @tap="$emit('remove', shift.id)"
            >
              撤销
            </button>
          </view>
        </view>
      </scroll-view>

      <view class="shift-foot">
        <button
          class="shift-btn"
          @tap="$emit('close')"
        >
          取消
        </button>
        <button
          class="shift-btn is-primary"
          :disabled="!canApply"
          @tap="confirm"
        >
          确认（{{ selected.length }} 门）
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { addDays, formatDateWithWeekday } from '@/utils/xmuSchedule'
import { holidayFor } from '@/utils/holidays'

const props = defineProps({
  sourceDate: { type: String, required: true },
  items: { type: Array, default: () => [] },
  shifts: { type: Array, default: () => [] },
  entries: { type: Array, default: () => [] },
  presetIds: { type: Array, default: () => [] },
  now: { type: Date, default: () => new Date() }
})
const emit = defineEmits(['apply', 'remove', 'close'])

const mode = ref('move')
const targetDate = ref(addDays(props.sourceDate, 1))
const selected = ref([])

const classItems = computed(() =>
  props.items.filter((item) => item.kind === 'class')
)
const classIds = computed(() => classItems.value.map((item) => item.id))
const targetHoliday = computed(() => holidayFor(targetDate.value))
const canApply = computed(
  () =>
    selected.value.length > 0 &&
    targetDate.value &&
    targetDate.value !== props.sourceDate
)
const recentShifts = computed(() =>
  [...props.shifts].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5)
)

watch(
  () => [props.sourceDate, props.presetIds],
  () => {
    targetDate.value = addDays(props.sourceDate, 1)
    const available = new Set(classIds.value)
    const preset = props.presetIds.filter((id) => available.has(id))
    selected.value = preset.length ? [...new Set(preset)] : [...classIds.value]
  },
  { immediate: true, deep: true }
)

function toggle(id) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id]
}
function selectAll() {
  selected.value = [...classIds.value]
}
function clearAll() {
  selected.value = []
}
function shiftSummary(shift) {
  const names = shift.classIds
    .map((id) => props.entries.find((entry) => entry.id === id)?.title)
    .filter(Boolean)
  return `${shift.mode === 'copy' ? '复制' : '移动'}${names.length ? '：' + names.join('、') : ''}`
}
function confirm() {
  if (!canApply.value) return
  emit('apply', {
    mode: mode.value,
    sourceDate: props.sourceDate,
    targetDate: targetDate.value,
    classIds: [...selected.value]
  })
}
</script>

<style lang="scss" scoped>
.shift-mask {
  position: fixed;
  inset: 0;
  z-index: 220;
  background: rgba(31, 43, 54, 0.42);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.shift-sheet {
  width: 100%;
  max-height: 92vh;
  background: $color-bg-page;
  border-radius: 24px 24px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.shift-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 12px;
  background: $color-bg-card;
  border-bottom: 1px solid $color-border;
}
.shift-head__eyebrow {
  display: block;
  font-size: 10px;
  letter-spacing: 2px;
  color: $brand-color;
  font-weight: 700;
}
.shift-head__title {
  display: block;
  margin-top: 2px;
  font-size: 19px;
  font-weight: 750;
}
.shift-head__close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: $color-bg-soft;
  color: $color-text-secondary;
  font-size: 22px;
  line-height: 1;
}
.shift-body {
  flex: 1;
  min-height: 0;
  padding: 16px 20px 24px;
  box-sizing: border-box;
}
.shift-source {
  padding: 12px 14px;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
}
.shift-source__label {
  display: block;
  font-size: 10px;
  font-weight: 700;
  color: $color-text-secondary;
}
.shift-source__value {
  display: block;
  margin-top: 3px;
  font-size: 16px;
  font-weight: 750;
}
.shift-source__meta {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  color: $color-text-secondary;
}
.shift-mode {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}
.shift-mode__item {
  flex: 1;
  padding: 9px 0;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 12px;
  font-weight: 700;
  &.is-active {
    border-color: $brand-color;
    background: $brand-color;
    color: #fff;
  }
}
.shift-hint {
  display: block;
  margin-top: 6px;
  font-size: 10px;
  line-height: 1.7;
  color: $color-text-secondary;
}
.shift-target {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
}
.shift-target__picker {
  margin-top: 6px;
  padding: 10px 12px;
  border: 1px solid $color-border;
  border-radius: 10px;
  background: $color-bg-soft;
  font-size: 13px;
}
.shift-target__holiday {
  display: block;
  margin-top: 6px;
  font-size: 10px;
  font-weight: 700;
  color: $color-error;
  &.is-work {
    color: $color-warning;
  }
}
.shift-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 16px 0 8px;
}
.shift-list-head__title {
  font-size: 13px;
  font-weight: 750;
}
.shift-list-head__actions {
  display: flex;
  gap: 10px;
}
.shift-link {
  font-size: 11px;
  font-weight: 700;
  color: $brand-color;
}
.shift-row {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  margin-top: 6px;
  border: 1px solid $color-border;
  border-radius: 12px;
  background: $color-bg-card;
  text-align: left;
  &.is-checked {
    border-color: $brand-color;
    background: $brand-color-light;
  }
}
.shift-check {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  border: 1px solid $color-border;
  border-radius: 5px;
  background: $color-bg-card;
  color: $brand-color;
  font-size: 12px;
  line-height: 17px;
  text-align: center;
}
.is-checked .shift-check {
  border-color: $brand-color;
  background: $brand-color;
  color: #fff;
}
.shift-row__main {
  flex: 1;
  min-width: 0;
}
.shift-row__title {
  display: block;
  font-size: 13px;
  font-weight: 700;
}
.shift-row__meta {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  color: $color-text-secondary;
}
.shift-empty {
  padding: 20px;
  border-radius: 12px;
  background: $color-bg-card;
  text-align: center;
  font-size: 12px;
  color: $color-text-secondary;
}
.shift-history {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid $color-border;
}
.shift-history__title {
  display: block;
  font-size: 11px;
  font-weight: 700;
  color: $color-text-secondary;
}
.shift-history__row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}
.shift-history__main {
  flex: 1;
  min-width: 0;
}
.shift-history__desc {
  display: block;
  font-size: 11px;
  font-weight: 700;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.shift-history__meta {
  display: block;
  margin-top: 1px;
  font-size: 9px;
  color: $color-text-secondary;
}
.shift-history__remove {
  flex-shrink: 0;
  padding: 4px 9px;
  border-radius: 999px;
  background: $color-error-bg;
  color: $color-error;
  font-size: 10px;
}
.shift-foot {
  display: flex;
  gap: 10px;
  padding: 12px 20px calc(14px + env(safe-area-inset-bottom));
  background: $color-bg-card;
  border-top: 1px solid $color-border;
}
.shift-btn {
  flex: 1;
  padding: 11px 0;
  border: 1px solid $color-border;
  border-radius: 12px;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 14px;
  font-weight: 700;
  &.is-primary {
    flex: 2;
    border-color: $brand-color;
    background: $brand-color;
    color: #fff;
  }
  &[disabled] {
    opacity: 0.5;
  }
}
@media (min-width: 900px) {
  .shift-mask {
    align-items: center;
  }
  .shift-sheet {
    width: 560px;
    max-height: 86vh;
    border-radius: 20px;
  }
}
</style>
