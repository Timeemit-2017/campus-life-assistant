<template>
  <view class="twp">
    <button
      class="plain-button twp__field"
      :aria-label="(title || '选择时间') + '，当前 ' + modelValue"
      @tap.stop="openPicker"
    >
      <text class="twp__value">{{ modelValue || '--:--' }}</text>
      <MapIcon
        name="chevron"
        :size="13"
        color="#75838e"
      />
    </button>
    <view
      v-if="visible"
      class="twp__layer"
      @tap.stop
    >
      <view
        class="twp__mask"
        @tap="cancel"
      />
      <view class="twp__card">
        <view class="twp__head">
          <text class="twp__title">{{ title || '选择时间' }}</text>
          <button
            class="plain-button twp__head-cancel"
            @tap="cancel"
          >
            取消
          </button>
        </view>
        <view class="twp__wheels">
          <view class="twp__wheel-col">
            <text class="twp__unit">时</text>
            <TimeWheel
              v-model="draftHour"
              :items="hourItems"
              label="小时"
            />
          </view>
          <text class="twp__colon">:</text>
          <view class="twp__wheel-col">
            <text class="twp__unit">分</text>
            <TimeWheel
              v-model="draftMinute"
              :items="minuteItems"
              label="分钟"
            />
          </view>
        </view>
        <view class="twp__foot">
          <button
            class="plain-button twp__btn"
            @tap="cancel"
          >
            取消
          </button>
          <button
            class="plain-button twp__btn is-primary"
            @tap="confirm"
          >
            确定
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, watch } from 'vue'
import MapIcon from '@/components/MapIcon.vue'
import TimeWheel from '@/components/TimeWheel.vue'

defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  modelValue: { type: String, default: '' },
  title: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'open-change'])

const pad = (value) => String(value).padStart(2, '0')
const hourItems = Array.from({ length: 24 }, (_, index) => pad(index))
const minuteItems = Array.from({ length: 60 }, (_, index) => pad(index))

const visible = ref(false)
const draftHour = ref('00')
const draftMinute = ref('00')

function parseTime(value) {
  const [hour, minute] = String(value || '00:00')
    .split(':')
    .map(Number)
  return {
    hour: Number.isFinite(hour) ? pad(Math.min(23, Math.max(0, hour))) : '00',
    minute: Number.isFinite(minute) ? pad(Math.min(59, Math.max(0, minute))) : '00'
  }
}

function setVisible(next) {
  if (visible.value === next) return
  visible.value = next
  emit('open-change', next)
}
function openPicker() {
  const { hour, minute } = parseTime(props.modelValue)
  draftHour.value = hour
  draftMinute.value = minute
  setVisible(true)
}
function cancel() {
  setVisible(false)
}
function confirm() {
  emit('update:modelValue', `${draftHour.value}:${draftMinute.value}`)
  setVisible(false)
}
function close() {
  setVisible(false)
}

watch(
  () => visible.value,
  (open) => {
    if (!open) return
    const { hour, minute } = parseTime(props.modelValue)
    draftHour.value = hour
    draftMinute.value = minute
  }
)

defineExpose({ close })
</script>

<style scoped lang="scss">
@use '@/motion.scss' as *;
.twp {
  flex: 1;
  min-width: 0;
}
.twp__field {
  width: 100%;
  box-sizing: border-box;
  height: 34px;
  padding: 0 10px;
  border: 1px solid $color-border;
  border-radius: 10px;
  background: $color-bg-soft;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 13px;
  color: $color-text-primary;
}
.twp__value {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.twp__layer {
  position: fixed;
  inset: 0;
  z-index: 400;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  box-sizing: border-box;
}
.twp__mask {
  position: absolute;
  inset: 0;
  background: rgba(31, 43, 54, 0.42);
}
.twp__card {
  @include enter-panel(time-enter, 8px, .96);
  position: relative;
  width: 100%;
  max-width: 280px;
  max-height: 100%;
  overflow-y: auto;
  box-sizing: border-box;
  padding: 16px 18px 14px;
  border-radius: 18px;
  background: $color-bg-card;
  box-shadow: 0 14px 40px rgba(42, 60, 78, 0.28);
}
.twp__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.twp__title {
  font-size: 15px;
  font-weight: 750;
  color: $color-text-primary;
}
.twp__head-cancel {
  font-size: 12px;
  color: $brand-color;
  padding: 4px 0;
}
.twp__wheels {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 10px;
}
.twp__wheel-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.twp__unit {
  font-size: 10px;
  color: $color-text-secondary;
  letter-spacing: 1px;
}
.twp__colon {
  margin-top: 14px;
  font-size: 22px;
  font-weight: 750;
  color: $brand-deep;
}
.twp__foot {
  display: flex;
  gap: 10px;
  margin-top: 10px;
}
.twp__btn {
  flex: 1;
  text-align: center;
  padding: 9px 0;
  border-radius: 11px;
  border: 1px solid $color-border;
  background: $color-bg-soft;
  color: $color-text-regular;
  font-size: 13px;
  font-weight: 700;
  &.is-primary {
    border-color: $brand-color;
    background: $brand-color;
    color: #ffffff;
  }
}
</style>
