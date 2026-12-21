<template>
  <view
    class="shift-mask"
    @tap.self="$emit('close')"
  >
    <view class="shift-sheet" @tap.stop>
      <view class="shift-head">
        <view>
          <text class="shift-head__eyebrow">RESCHEDULE</text>
          <text class="shift-head__title">{{ classItems.length ? '调课 / 复制课程' : '调课记录' }}</text>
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
          <text class="shift-source__meta">{{ classItems.length }} 门可调课程</text>
        </view>

        <view v-if="classItems.length" class="shift-mode">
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
        <text v-if="classItems.length" class="shift-hint">
          {{ mode === 'copy' ? '保留源日期课程，同时在目标日期增加一份。' : '隐藏源日期选中课程，并移动到目标日期。' }}
        </text>

        <view v-if="classItems.length" class="shift-target">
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

        <view v-if="classItems.length" class="shift-list-head">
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
          v-if="!classItems.length && !history.length"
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
          v-if="history.length"
          class="shift-history"
        >
          <text class="shift-history__title">全部调课记录</text>
          <view
            v-for="shift in history"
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
          {{ classItems.length ? '取消' : '关闭' }}
        </button>
        <button
          :class="{ 'is-disabled': !canApply }"
          v-if="classItems.length"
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
import { isShiftSource } from '@/utils/schedule'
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

const classItems = computed(() => props.items.filter(isShiftSource))
const classIds = computed(() => classItems.value.map((item) => item.id))
const targetHoliday = computed(() => holidayFor(targetDate.value))
const canApply = computed(
  () =>
    selected.value.length > 0 &&
    targetDate.value &&
    targetDate.value !== props.sourceDate
)
const history = computed(() =>
  [...props.shifts].sort((a, b) => b.createdAt - a.createdAt)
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

<style scoped lang="scss" src="./ScheduleShiftPanel.scss"></style>
