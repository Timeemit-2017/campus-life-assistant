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
        <text class="pin-sheet__eyebrow">地图选点 · {{ campusName || '校园' }}</text>
        <text class="pin-sheet__title">{{ title }}</text>
        <text class="pin-sheet__meta">{{ subtitle }}</text>
      </view>
      <view
        v-if="panel === 'schedule'"
        class="pin-quick"
      >
        <view class="pin-quick__head">
          <text class="pin-quick__title">快速添加日程</text>
          <button
            class="plain-button pin-quick__back"
            @tap="panel = ''"
          >
            返回
          </button>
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
      <view
        v-else-if="panel === 'ledger'"
        class="pin-quick"
      >
        <view class="pin-quick__head">
          <text class="pin-quick__title">快速记账</text>
          <button
            class="plain-button pin-quick__back"
            @tap="panel = ''"
          >
            返回
          </button>
        </view>
        <view class="pin-quick__tabs">
          <button
            class="plain-button pin-quick__tab"
            :class="{ 'is-active': ledgerForm.type === 'expense' }"
            @tap="setLedgerType('expense')"
          >
            支出
          </button>
          <button
            class="plain-button pin-quick__tab"
            :class="{ 'is-active': ledgerForm.type === 'income' }"
            @tap="setLedgerType('income')"
          >
            收入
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
      <view
        v-else-if="panel === 'route'"
        class="pin-quick pin-route"
      >
        <view class="pin-quick__head">
          <text class="pin-quick__title">步行出发</text>
          <button
            class="plain-button pin-quick__back"
            @tap="panel = ''"
          >
            返回
          </button>
        </view>
        <view class="pin-route__stops">
          <view class="pin-route__stop">
            <view class="pin-route__dot is-start" />
            <button
              class="plain-button pin-route__origin"
              @tap="$emit('locate')"
            >
              <text>{{ position ? '我的位置' : '点击获取我的位置' }}</text>
              <text>{{ position ? '重新定位' : '允许定位后使用当前位置' }}</text>
            </button>
          </view>
          <view class="pin-route__stop">
            <view class="pin-route__dot is-end" />
            <text class="pin-route__dest">{{ title }}</text>
          </view>
        </view>
        <view
          v-if="position && routeReady"
          class="pin-route__distance"
        >
          <text class="pin-route__km">{{ distance }}</text>
          <text>直线距离</text>
        </view>
        <text class="pin-route__note">{{ routeNote }}</text>
        <!-- #ifdef H5 -->
        <a
          class="pin-route__go"
          :href="routeUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          <MapIcon
            name="route"
            color="#fff"
            :size="18"
          />
          <text>{{ routeReady ? '打开高德步行导航' : '在高德搜索此地点' }}</text>
          <text class="pin-route__arrow">↗</text>
        </a>
        <!-- #endif -->
        <!-- #ifndef H5 -->
        <button
          class="plain-button pin-route__go"
          @tap="$emit('navigate', routeTarget)"
        >
          <MapIcon
            name="route"
            color="#fff"
            :size="18"
          />
          <text>{{ routeReady ? '打开地图导航' : '复制地点名称' }}</text>
        </button>
        <!-- #endif -->
      </view>
      <view
        v-else
        class="pin-sheet__actions"
      >
        <button
          v-for="action in actions"
          :key="action.key"
          class="plain-button pin-sheet__btn"
          :class="{ 'is-primary': action.primary, 'is-active': action.active }"
          :disabled="action.disabled"
          @tap="onAction(action)"
        >
          <MapIcon
            :name="action.icon"
            :size="20"
            :color="action.iconColor"
          />
          <text class="pin-sheet__btn-label">{{ action.label }}</text>
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import MapIcon from '@/components/MapIcon.vue'
import TimeWheelPicker from '@/components/TimeWheelPicker.vue'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, getTodayStr } from '@/utils/ledger'
import { hasMapCoordinates, mapRouteUrl } from '@/utils/map'

defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  open: Boolean,
  place: { type: Object, default: null },
  coords: { type: Object, default: null },
  campusName: { type: String, default: '' },
  position: { type: Object, default: null },
  distance: { type: String, default: '' },
  favorited: Boolean,
  anchor: { type: Object, default: null }
})
const emit = defineEmits([
  'close',
  'toggle-favorite',
  'locate',
  'navigate',
  'quick-save-schedule',
  'detail-schedule',
  'quick-save-ledger',
  'detail-ledger'
])

const CARD_WIDTH = 300
const CARD_HEIGHTS = { schedule: 400, ledger: 400, route: 390, actions: 250 }
const GAP = 12
const EDGE = 16
const ARROW_INSET = 24
const ICON_INK = '#4f6d85'
const ICON_ON_PRIMARY = '#ffffff'

const { windowWidth, windowHeight } = uni.getSystemInfoSync()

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
      iconColor: ICON_INK,
      active: props.favorited,
      disabled: !props.place
    },
    { key: 'ledger', event: 'ledger', icon: 'plus', label: '记账', iconColor: ICON_INK },
    {
      key: 'schedule',
      event: 'schedule',
      icon: 'calendar',
      label: '日程',
      iconColor: ICON_ON_PRIMARY,
      primary: true
    },
    {
      key: 'navigate',
      event: 'navigate',
      icon: 'route',
      label: '导航',
      iconColor: ICON_INK,
      disabled: !hasTarget
    }
  ]
})

const panel = ref('')
const wheelOpen = ref(false)
const scheduleForm = reactive({ title: '', date: '', startTime: '', endTime: '' })
const ledgerForm = reactive({
  type: 'expense',
  category: EXPENSE_CATEGORIES[0],
  amount: '',
  date: getTodayStr(),
  note: ''
})
const ledgerCategories = computed(() =>
  ledgerForm.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
)

const routeTarget = computed(() => {
  if (props.place) return props.place
  if (props.coords) {
    return {
      name: '此处',
      zone: props.campusName || '校园',
      campus: '',
      lat: props.coords.lat,
      lng: props.coords.lng
    }
  }
  return null
})
const routeReady = computed(() => hasMapCoordinates(routeTarget.value))
const routeUrl = computed(() => (routeTarget.value ? mapRouteUrl(routeTarget.value, props.position) : ''))
const routeNote = computed(() =>
  routeReady.value
    ? '步行路线和预计时间将在地图应用中展示。'
    : '请在地图搜索结果中确认楼栋与入口。'
)

function formatDateKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
function formatTimeKey(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
function toMinutes(time) {
  const [h, m] = String(time || '').split(':').map(Number)
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null
}
function fromMinutes(total) {
  const clamped = Math.max(0, Math.min(1439, total))
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`
}
function onStartTimeChange(nextStart) {
  const prevStart = toMinutes(scheduleForm.startTime)
  const end = toMinutes(scheduleForm.endTime)
  const nextStartMinutes = toMinutes(nextStart)
  scheduleForm.startTime = nextStart
  if (prevStart === null || end === null || nextStartMinutes === null) return
  // 结束时间早于新起始时间时，把结束时间顺延为“原来持续时间 + 新起始时间”
  if (end < nextStartMinutes) {
    const duration = Math.max(1, end - prevStart)
    scheduleForm.endTime = fromMinutes(nextStartMinutes + duration)
  }
}
function openSchedulePanel() {
  const start = new Date(Date.now() + 30 * 60 * 1000)
  start.setSeconds(0, 0)
  if (start.getMinutes() > 30) {
    start.setHours(start.getHours() + 1)
    start.setMinutes(0)
  } else {
    start.setMinutes(30)
  }
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  scheduleForm.title = props.place?.name || ''
  scheduleForm.date = formatDateKey(start)
  scheduleForm.startTime = formatTimeKey(start)
  scheduleForm.endTime = formatTimeKey(end)
  panel.value = 'schedule'
}
function openLedgerPanel() {
  ledgerForm.type = 'expense'
  ledgerForm.category = EXPENSE_CATEGORIES[0]
  ledgerForm.amount = ''
  ledgerForm.date = getTodayStr()
  ledgerForm.note = props.place ? `在${props.place.name}` : ''
  panel.value = 'ledger'
}
function setLedgerType(type) {
  ledgerForm.type = type
  ledgerForm.category = type === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
}
function onAction(action) {
  if (action.disabled) return
  if (action.key === 'schedule') {
    openSchedulePanel()
    return
  }
  if (action.key === 'ledger') {
    openLedgerPanel()
    return
  }
  if (action.key === 'navigate') {
    if (routeTarget.value) panel.value = 'route'
    return
  }
  emit(action.event)
}

watch(
  () => [props.open, props.anchor, props.place?.id],
  () => {
    panel.value = ''
    wheelOpen.value = false
  }
)

const anchored = computed(
  () => Number.isFinite(props.anchor?.clientX) && Number.isFinite(props.anchor?.clientY)
)
// 点击点下方放不下整张卡片时改为向上弹出，避免卡片被 tabBar 挡住
const above = computed(
  () =>
    anchored.value &&
    props.anchor.clientY + CARD_HEIGHTS[panel.value || 'actions'] + EDGE > windowHeight - 70
)
const cardLayout = computed(() => {
  const width = Math.min(CARD_WIDTH, windowWidth - EDGE * 2)
  const left = Math.min(Math.max(props.anchor.clientX - width / 2, EDGE), windowWidth - width - EDGE)
  return { width, left }
})
const sheetStyle = computed(() => {
  if (!anchored.value) return {}
  const { width, left } = cardLayout.value
  const style = { width: `${width}px`, left: `${left}px` }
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

<style scoped lang="scss">
.pin-sheet {
  position: fixed;
  inset: 0;
  z-index: 30;
  &.is-wheel-open {
    /* 时间滚轮弹层需要盖过自绘 tabBar（z-index: 99） */
    z-index: 120;
  }
}
.pin-sheet__mask {
  position: absolute;
  inset: 0;
  // background: rgba(31, 43, 54, 0.28);
}
.pin-sheet__body {
  position: absolute;
  left: 0;
  right: 0;
  box-sizing: border-box;
  /* 自绘 tabBar 固定贴在底部（约 57px），操作层要浮在它上面 */
  bottom: calc(57px + env(safe-area-inset-bottom));
  padding: 20px 18px 16px;
  background: $color-bg-card;
  border-radius: 22px 22px 0 0;
  box-shadow: 0 -8px 30px rgba(42, 60, 78, 0.16);
}
/* 传入 anchor（点击位置）时改为贴着点击点浮动的小卡片 */
.pin-sheet__body.is-anchored {
  right: auto;
  bottom: auto;
  border-radius: 18px;
  padding: 16px 16px 14px;
  box-shadow: 0 12px 32px rgba(42, 60, 78, 0.24);
}
/* 指向点击位置的尖角：默认在卡片上沿，卡片翻到点击点上方时移到下沿 */
.pin-sheet__arrow {
  position: absolute;
  top: -6px;
  width: 14px;
  height: 14px;
  margin-left: -7px;
  background: $color-bg-card;
  transform: rotate(45deg);
  border-radius: 3px;
  &.is-above {
    top: auto;
    bottom: -6px;
  }
}
.pin-sheet__eyebrow {
  display: block;
  font-size: 11px;
  letter-spacing: 1px;
  font-weight: 700;
  color: $brand-color;
}
.pin-sheet__title {
  display: block;
  margin-top: 5px;
  font-size: 20px;
  font-weight: 750;
  line-height: 1.35;
  color: $color-text-primary;
}
.pin-sheet__meta {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: $color-text-regular;
}
.pin-sheet__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;
}
.pin-sheet__btn {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 11px 4px 9px;
  border: 1px solid $color-border;
  border-radius: 14px;
  background: $color-bg-soft;
  &.is-primary {
    border-color: $brand-color;
    background: $brand-color;
  }
  &.is-active {
    border-color: $brand-color;
    background: $brand-color-light;
  }
  &[disabled] {
    opacity: 0.45;
  }
}
.pin-sheet__btn-label {
  font-size: 12px;
  font-weight: 700;
  line-height: 1.2;
  color: $color-text-primary;
}
.is-primary .pin-sheet__btn-label {
  color: #ffffff;
}
.is-active .pin-sheet__btn-label {
  color: $brand-deep;
}
.pin-quick {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}
.pin-quick__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.pin-quick__title {
  font-size: 12px;
  font-weight: 700;
  color: $brand-deep;
}
.pin-quick__back {
  font-size: 12px;
  color: $brand-color;
  padding: 2px 0;
}
.pin-quick__field {
  display: flex;
  align-items: center;
  gap: 6px;
}
.pin-quick__label {
  width: 32px;
  flex-shrink: 0;
  font-size: 12px;
  color: $color-text-regular;
}
.pin-quick__input,
.pin-quick__picker {
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  height: 34px;
  padding: 0 10px;
  border: 1px solid $color-border;
  border-radius: 10px;
  background: $color-bg-soft;
  font-size: 13px;
  color: $color-text-primary;
}
.pin-quick__picker-wrap {
  flex: 1;
  min-width: 0;
}
.pin-quick__picker {
  display: flex;
  align-items: center;
  line-height: 32px;
}
.pin-quick__dash {
  color: $color-text-regular;
  font-size: 12px;
}
.pin-quick__tabs {
  display: flex;
  gap: 6px;
}
.pin-quick__tab {
  flex: 1;
  text-align: center;
  padding: 6px 0;
  border: 1px solid $color-border;
  border-radius: 9px;
  background: $color-bg-soft;
  font-size: 12px;
  font-weight: 700;
  color: $color-text-regular;
  &.is-active {
    border-color: $brand-color;
    background: $brand-color-light;
    color: $brand-deep;
  }
}
.pin-quick__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pin-quick__chip {
  padding: 5px 10px;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-soft;
  font-size: 11px;
  color: $color-text-regular;
  &.is-active {
    border-color: $brand-color;
    background: $brand-color-light;
    color: $brand-deep;
    font-weight: 700;
  }
}
.pin-quick__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 2px;
}
.pin-quick__link {
  padding: 6px 2px;
  font-size: 12px;
  color: $brand-color;
}
.pin-quick__save {
  padding: 8px 18px;
  border-radius: 10px;
  background: $brand-color;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
}
.pin-route__stops {
  border: 1px solid $color-border;
  border-radius: 12px;
  padding: 2px 12px;
  background: $color-bg-soft;
}
.pin-route__stop {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  font-size: 13px;
  & + & {
    border-top: 1px solid $color-border;
  }
}
.pin-route__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  &.is-start {
    background: $brand-color;
  }
  &.is-end {
    background: $color-warning;
  }
}
.pin-route__origin {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  text {
    display: block;
    font-size: 13px;
    color: $color-text-primary;
  }
  text:last-child {
    font-size: 10px;
    color: $color-text-secondary;
  }
}
.pin-route__dest {
  font-size: 13px;
  color: $color-text-primary;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pin-route__distance {
  display: flex;
  align-items: baseline;
  gap: 6px;
  text:last-child {
    font-size: 11px;
    color: $color-text-secondary;
  }
}
.pin-route__km {
  font-size: 22px;
  font-weight: 750;
  color: $color-text-primary;
}
.pin-route__note {
  display: block;
  font-size: 11px;
  line-height: 1.7;
  color: $color-text-secondary;
}
.pin-route__go {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-sizing: border-box;
  min-height: 42px;
  padding: 10px 14px;
  border-radius: 12px;
  background: $brand-color;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
}
.pin-route__arrow {
  margin-left: auto;
  font-size: 14px;
}

/* 桌面端 tabBar 变成左侧栏，操作层贴底并让出侧栏宽度 */
@media (min-width: 900px) {
  .pin-sheet__body:not(.is-anchored) {
    left: 216px;
    bottom: 0;
    border-radius: 0;
    padding: 20px 28px 20px;
  }
}
</style>
