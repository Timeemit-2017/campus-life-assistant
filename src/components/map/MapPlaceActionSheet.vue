<template>
  <view
    v-if="open"
    class="pin-sheet"
    :class="{ 'is-wheel-open': wheelOpen }"
  >
    <view
      class="pin-sheet__mask"
      @tap="$emit('close')"
    />
    <view
      class="pin-sheet__body"
      :class="{ 'is-anchored': anchored }"
      :style="sheetStyle"
    >
      <view
        v-if="anchored"
        class="pin-sheet__arrow"
        :class="{ 'is-above': above }"
        :style="arrowStyle"
      />
      <view class="pin-sheet__head">
        <view class="pin-sheet__heading">
          <text class="pin-sheet__title">{{ title }}</text>
          <text class="pin-sheet__meta">{{ campusName }} · {{ subtitle }}</text>
        </view>
        <MapButton v-if="place && !panel" class="correction" @activate="$emit('correct')">纠错</MapButton>
        <MapButton class="pin-sheet__close" icon="close" label="关闭地点详情" :size="18" @activate="$emit('close')" />
      </view>
      <view
        v-if="!panel && bills.length"
        class="pin-bills"
      >
        <text>{{ billScope }}</text>
        <view v-for="bill in bills.slice(0, 3)" :key="bill.id" class="pin-bills__row">
          <text>{{ bill.date.slice(5) }} · {{ bill.note || bill.merchant || bill.category }}</text>
          <text>{{ BILL_TYPE_LABELS[bill.type] }} ¥{{ Number(bill.amount).toFixed(2) }}</text>
        </view>
        <button class="plain-button pin-bills__more" @tap="$emit('records')">
          查看全部 {{ bills.length }} 笔账单 →
        </button>
      </view>
      <view v-if="panel === 'schedule'" class="pin-quick">
        <view class="pin-quick__head">
          <text class="pin-quick__title">快速添加日程</text>
          <button class="plain-button pin-quick__back" @tap="panel = ''">返回</button>
        </view>
        <view class="pin-quick__field">
          <text class="pin-quick__label">名称</text>
          <input
            v-model="scheduleForm.title"
            class="pin-quick__input"
            maxlength="30"
            placeholder="日程名称"
          />
        </view>
        <view class="pin-quick__field">
          <text class="pin-quick__label">日期</text>
          <picker
            class="pin-quick__picker-wrap"
            mode="date"
            :value="scheduleForm.date"
            @change="scheduleForm.date = $event.detail.value"
          >
            <view class="pin-quick__picker">{{ scheduleForm.date }}</view>
          </picker>
        </view>
        <view class="pin-quick__field">
          <text class="pin-quick__label">时间</text>
          <TimeWheelPicker
            title="开始时间"
            :model-value="scheduleForm.startTime"
            @update:model-value="onStartTimeChange"
            @open-change="wheelOpen = $event"
          />
          <text class="pin-quick__dash">-</text>
          <TimeWheelPicker
            title="结束时间"
            :model-value="scheduleForm.endTime"
            @update:model-value="scheduleForm.endTime = $event"
            @open-change="wheelOpen = $event"
          />
        </view>
        <view class="pin-quick__foot">
          <button
            class="plain-button pin-quick__link"
            @tap="$emit('detail-schedule', { ...scheduleForm })"
          >
            详细配置
          </button>
          <button
            class="plain-button pin-quick__save"
            @tap="$emit('quick-save-schedule', { ...scheduleForm })"
          >
            保存日程
          </button>
        </view>
      </view>
      <view v-else-if="panel === 'ledger'" class="pin-quick">
        <view class="pin-quick__head">
          <text class="pin-quick__title">快速记账</text>
          <button class="plain-button pin-quick__back" @tap="panel = ''">返回</button>
        </view>
        <view class="pin-quick__tabs">
          <button
            v-for="type in QUICK_BILL_TYPES"
            :key="type"
            class="plain-button pin-quick__tab"
            :class="{ 'is-active': ledgerForm.type === type }"
            @tap="setLedgerType(type)"
          >
            {{ BILL_TYPE_LABELS[type] }}
          </button>
        </view>
        <view class="pin-quick__field">
          <text class="pin-quick__label">金额</text>
          <input
            v-model="ledgerForm.amount"
            class="pin-quick__input"
            type="digit"
            maxlength="12"
            placeholder="金额（元）"
          />
        </view>
        <view class="pin-quick__chips">
          <button
            v-for="cat in ledgerCategories"
            :key="cat"
            class="plain-button pin-quick__chip"
            :class="{ 'is-active': ledgerForm.category === cat }"
            @tap="ledgerForm.category = cat"
          >
            {{ cat }}
          </button>
        </view>
        <view class="pin-quick__foot">
          <button
            class="plain-button pin-quick__link"
            @tap="$emit('detail-ledger', { ...ledgerForm })"
          >
            详细配置
          </button>
          <button
            class="plain-button pin-quick__save"
            @tap="$emit('quick-save-ledger', { ...ledgerForm })"
          >
            保存记账
          </button>
        </view>
      </view>
      <view v-else class="pin-sheet__actions">
        <button
          v-for="action in actions"
          :key="action.key"
          class="plain-button pin-sheet__btn"
          :class="{ 'is-primary': action.primary, 'is-active': action.active }"
          :disabled="action.disabled"
          @tap="onAction(action)"
        >
          <MapIcon :name="action.icon" :size="20" :color="action.primary ? ICON_ON_PRIMARY : ICON_INK" />
          <text class="pin-sheet__btn-label">{{ action.label }}</text>
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import MapIcon from '@/components/MapIcon.vue'
import MapButton from '@/components/MapButton.vue'
import TimeWheelPicker from '@/components/TimeWheelPicker.vue'
import { BILL_TYPE_LABELS } from '@/utils/ledger'
import { QUICK_BILL_TYPES, usePlaceQuickForms } from './usePlaceQuickForms'

defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  open: Boolean,
  bills: { type: Array, default: () => [] },
  billScope: { type: String, default: '' },
  place: { type: Object, default: null },
  coords: { type: Object, default: null },
  campusName: { type: String, default: '' },
  distance: { type: String, default: '' },
  favorited: Boolean,
  anchor: { type: Object, default: null }
})
const emit = defineEmits([
  'records', 'close', 'toggle-favorite', 'correct', 'navigate',
  'quick-save-schedule', 'detail-schedule', 'quick-save-ledger', 'detail-ledger'
])

const CARD_WIDTH = 320
const CARD_HEIGHTS = { schedule: 325, ledger: 330, actions: 160 }
const GAP = 22
const EDGE = 16
const ARROW_INSET = 24
const ICON_INK = '#1a5ba8'
const ICON_ON_PRIMARY = '#ffffff'

const viewport = ref(uni.getSystemInfoSync())
function resize({ size }) {
  viewport.value = size
}
uni.onWindowResize(resize)
onUnmounted(() => uni.offWindowResize(resize))

const title = computed(() => props.place?.name || '此处')
const subtitle = computed(() =>
  props.place
    ? `${props.place.cat} · ${props.place.zone}`
    : '附近没有匹配的校园地点，仍可记录位置'
)

// 收藏需要有具体地点，导航有地点或坐标都行，记账/日程始终可用
const actions = computed(() => {
  const hasTarget = Boolean(props.place || props.coords)
  return [
    {
      key: 'favorite',
      event: 'toggle-favorite',
      icon: 'star',
      label: props.favorited ? '已收藏' : '收藏',
      active: props.favorited,
      disabled: !props.place
    },
    { key: 'ledger', icon: 'wallet', label: '记账' },
    { key: 'schedule', icon: 'calendar', label: '日程' },
    {
      key: 'navigate',
      event: 'navigate',
      icon: 'route',
      label: '导航',
      primary: true,
      disabled: !hasTarget
    }
  ]
})

const {
  panel, wheelOpen, openForm, scheduleForm, onStartTimeChange,
  ledgerForm, ledgerCategories, setLedgerType
} = usePlaceQuickForms(props)

function onAction(action) {
  if (action.disabled) return
  if (action.event) emit(action.event)
  else openForm(action.key)
}

const anchored = computed(
  () => Number.isFinite(props.anchor?.clientX) && Number.isFinite(props.anchor?.clientY)
)
const bottomBar = computed(() => viewport.value.windowWidth >= 900 ? 0 : 60 + (viewport.value.safeAreaInsets?.bottom || 0))
const spaceBelow = computed(() => viewport.value.windowHeight - bottomBar.value - props.anchor.clientY)
const above = computed(() => {
  if (!anchored.value) return false
  const rows = Math.min(3, props.bills.length)
  const billsHeight = !panel.value && rows ? 65 + rows * 24 : 0
  const height = CARD_HEIGHTS[panel.value || 'actions'] + billsHeight
  return spaceBelow.value < height + EDGE + GAP && props.anchor.clientY > spaceBelow.value
})
const cardLayout = computed(() => {
  const { windowWidth } = viewport.value
  const width = Math.min(CARD_WIDTH, windowWidth - EDGE * 2)
  const sidebar = windowWidth >= 900 ? 216 : 0
  const left = Math.min(Math.max(props.anchor.clientX - width / 2, sidebar + EDGE), windowWidth - width - EDGE)
  return { width, left }
})
const sheetStyle = computed(() => {
  if (!anchored.value) return {}
  const { width, left } = cardLayout.value
  const style = { width: `${width}px`, left: `${left}px` }
  const available = above.value ? props.anchor.clientY : spaceBelow.value
  style.maxHeight = `${Math.max(100, available - GAP - EDGE)}px`
  if (!wheelOpen.value && (panel.value || props.bills.length || available < 240)) style.overflowY = 'auto'
  if (above.value) style.bottom = `calc(100% - ${props.anchor.clientY}px + ${GAP}px)`
  else style.top = `${props.anchor.clientY + GAP}px`
  return style
})
const arrowStyle = computed(() => {
  if (!anchored.value) return {}
  const { width, left } = cardLayout.value
  const offset = Math.min(
    Math.max(props.anchor.clientX - left, ARROW_INSET),
    width - ARROW_INSET
  )
  return { left: `${offset}px` }
})
</script>

<style scoped lang="scss" src="./MapPlaceActionSheet.scss"></style>
