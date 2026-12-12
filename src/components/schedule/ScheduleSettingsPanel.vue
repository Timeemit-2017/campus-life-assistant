<template>
  <view
    class="settings-mask"
    @tap.self="$emit('close')"
  >
    <view class="settings-sheet">
      <view class="settings-head">
        <view>
          <text class="settings-head__eyebrow">CALIBRATION</text>
          <text class="settings-head__title">学期与节次校正</text>
        </view>
        <button
          class="plain-button settings-head__close"
          aria-label="关闭设置"
          @tap="$emit('close')"
        >
          ×
        </button>
      </view>

      <scroll-view
        class="settings-body"
        scroll-y
      >
        <view class="settings-block">
          <text class="settings-block__title">开学第一周</text>
          <view class="term-mode">
            <button
              class="term-mode__item"
              :class="{ 'is-active': draft.termStartMode === 'auto' }"
              @tap="draft.termStartMode = 'auto'"
            >
              自动读取
            </button>
            <button
              class="term-mode__item"
              :class="{ 'is-active': draft.termStartMode === 'manual' }"
              @tap="draft.termStartMode = 'manual'"
            >
              手动设置
            </button>
          </view>

          <template v-if="draft.termStartMode === 'auto'">
            <view class="settings-picker settings-picker--static">
              {{ draft.autoTermStart || draft.termStart }}（{{ autoWeekHint }}）
            </view>
            <text class="settings-note">
              来源：{{ draft.autoTermSource || '厦大校历' }} · 学期 {{ draft.termCode || '自动识别' }}。导入课表 ICS 时会优先采用文件里的 X-XMU-TERM-START。
            </text>
          </template>
          <template v-else>
            <picker
              mode="date"
              :value="draft.manualTermStart"
              @change="draft.manualTermStart = $event.detail.value"
            >
              <view class="settings-picker">{{ draft.manualTermStart }}（{{ manualWeekHint }}）▾</view>
            </picker>
            <text class="settings-note">
              周次按该日期所在周的周一计算；自动识别失败或需要覆盖时使用手动值。
            </text>
          </template>
        </view>

        <view class="settings-block">
          <view class="settings-block__row">
            <text class="settings-block__title">节次时间表</text>
            <button
              class="settings-link"
              @tap="resetPeriods"
            >
              恢复官方默认
            </button>
          </view>
          <view
            v-for="period in draft.periods"
            :key="period.index"
            class="period-row"
          >
            <text class="period-row__index">第{{ period.index }}节</text>
            <picker
              mode="time"
              :value="period.start"
              @change="period.start = $event.detail.value"
            >
              <view class="period-row__time">{{ period.start }} ▾</view>
            </picker>
            <text class="period-row__dash">-</text>
            <picker
              mode="time"
              :value="period.end"
              @change="period.end = $event.detail.value"
            >
              <view class="period-row__time">{{ period.end }} ▾</view>
            </picker>
            <button
              class="period-row__remove"
              aria-label="删除该节次"
              @tap="removePeriod(period)"
            >
              ×
            </button>
          </view>
          <button
            class="settings-add"
            @tap="addPeriod"
          >
            + 添加一节
          </button>
          <text class="settings-source">
            来源：{{ source.title }}（{{ source.publishedAt }} 发布）
          </text>
          <!-- #ifdef H5 -->
          <a
            class="settings-source-link"
            :href="source.url"
            target="_blank"
            rel="noopener noreferrer"
          >
            查看教务处原文 ↗
          </a>
          <!-- #endif -->
          <!-- #ifndef H5 -->
          <button
            class="settings-link"
            @tap="copySource"
          >
            复制来源链接
          </button>
          <!-- #endif -->
        </view>

        <view class="settings-block">
          <text class="settings-block__title">提醒提前量（分钟）</text>
          <view class="settings-grid">
            <view class="settings-field">
              <text>课程</text>
              <input
                v-model.number="draft.reminderMinutes.class"
                type="number"
                name="reminder-minutes"
                class="settings-input"
              />
            </view>
            <view class="settings-field">
              <text>考试</text>
              <input
                v-model.number="draft.reminderMinutes.exam"
                type="number"
                name="reminder-minutes"
                class="settings-input"
              />
            </view>
            <view class="settings-field">
              <text>活动</text>
              <input
                v-model.number="draft.reminderMinutes.event"
                type="number"
                name="reminder-minutes"
                class="settings-input"
              />
            </view>
          </view>
          <text class="settings-note">考试会在提前一天时额外提示一次；本版本为应用内提醒。</text>
        </view>

        <view class="settings-block">
          <button
            class="settings-toggle"
            :class="{ 'is-on': draft.quietHours.enabled }"
            @tap="draft.quietHours.enabled = !draft.quietHours.enabled"
          >
            <text>免打扰时段</text>
            <view
              class="settings-switch"
              :class="{ on: draft.quietHours.enabled }"
            >
              <view />
            </view>
          </button>
          <view
            v-if="draft.quietHours.enabled"
            class="settings-grid is-time"
          >
            <view class="settings-field">
              <text>开始</text>
              <picker
                mode="time"
                :value="draft.quietHours.start"
                @change="draft.quietHours.start = $event.detail.value"
              >
                <view class="settings-input">{{ draft.quietHours.start }} ▾</view>
              </picker>
            </view>
            <view class="settings-field">
              <text>结束</text>
              <picker
                mode="time"
                :value="draft.quietHours.end"
                @change="draft.quietHours.end = $event.detail.value"
              >
                <view class="settings-input">{{ draft.quietHours.end }} ▾</view>
              </picker>
            </view>
          </view>
          <text class="settings-note">免打扰期间不会弹出到点提醒，但日程仍会正常显示。</text>
        </view>

        <view class="settings-block">
          <text class="settings-block__title">账号</text>
          <view class="account-row">
            <view class="account-avatar">{{ accountInitial }}</view>
            <view class="account-main">
              <text class="account-name">{{ account.nickname }}</text>
              <text class="account-meta">{{ account.provider === 'wechat' ? '微信账号 · 可跨设备云恢复' : '本地账号 · 云备份使用此 ID' }}</text>
            </view>
            <button
              class="settings-link"
              @tap="editNickname"
            >
              改名
            </button>
          </view>
          <!-- #ifdef MP-WEIXIN -->
          <button
            v-if="account.provider !== 'wechat'"
            class="settings-cloud__btn"
            @tap="wechatLogin"
          >
            微信登录
          </button>
          <!-- #endif -->
          <!-- #ifndef MP-WEIXIN -->
          <text class="settings-note">当前端使用本地账号；微信小程序端可微信登录并跨设备恢复。</text>
          <!-- #endif -->
        </view>

        <view class="settings-block">
          <text class="settings-block__title">提醒权限</text>
          <text class="settings-note">
            每个日程可在编辑器中单独设置提前分钟。H5 开启浏览器通知后，日程页或标签页在后台时也可提示。
          </text>
          <button
            class="settings-cloud__btn"
            @tap="enableNotifications"
          >
            {{ notificationState === 'granted' ? '浏览器通知已开启' : notificationState === 'denied' ? '通知被拒绝，点击重试' : notificationState === 'unsupported' ? '当前端不支持浏览器通知' : '开启浏览器通知' }}
          </button>
          <text class="settings-note">
            微信小程序关闭后需要订阅消息模板与 uniCloud 定时云函数；当前版本为前台/标签页提醒，不会假装后台推送。
          </text>
        </view>

        <view class="settings-block">
          <text class="settings-block__title">云端备份（uniCloud）</text>
          <text class="settings-note">
            备份课表与学期设置到 uniCloud；未关联云空间时会提示失败，不影响本地数据。
          </text>
          <view class="settings-cloud">
            <button
              class="settings-cloud__btn"
              :disabled="cloudBusy"
              @tap="backupToCloud"
            >
              备份到云端
            </button>
            <button
              class="settings-cloud__btn"
              :disabled="cloudBusy"
              @tap="restoreFromCloud"
            >
              从云端恢复
            </button>
          </view>
          <text
            v-if="cloudMessage"
            class="settings-note is-cloud"
          >
            {{ cloudMessage }}
          </text>
          <text class="settings-note">
            {{ cloudReady ? '已检测到 uniCloud 运行时。' : '当前预览环境未检测到 uniCloud 运行时，部署后可启用。' }}
            正式上线请使用 uni-id 登录，并在云函数中校验用户身份。
          </text>
        </view>
      </scroll-view>

      <view class="settings-foot">
        <button
          class="settings-btn"
          @tap="$emit('close')"
        >
          取消
        </button>
        <button
          class="settings-btn is-primary"
          @tap="save"
        >
          保存设置
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import {
  XMU_PERIODS,
  XMU_PERIOD_SOURCE,
  createDefaultSettings,
  formatDateWithWeekday,
  minutesToTime,
  startOfWeek,
  timeToMinutes
} from '@/utils/xmuSchedule'
import { backupSchedule, cloudAvailable, restoreSchedule } from '@/utils/scheduleCloud'
import { notificationPermission, requestNotificationPermission } from '@/utils/reminders'
import { ensureAccount, loadAccount, loginWithWechat, updateNickname } from '@/utils/account'

const props = defineProps({
  settings: { type: Object, default: () => createDefaultSettings() },
  entries: { type: Array, default: () => [] }
})
const emit = defineEmits(['save', 'close', 'restore'])

const source = XMU_PERIOD_SOURCE
const draft = reactive({
  termStart: '',
  termStartMode: 'auto',
  manualTermStart: '',
  autoTermStart: '',
  autoTermSource: '',
  termCode: '',
  periods: [],
  reminderMinutes: { class: 30, exam: 30, event: 15 },
  quietHours: { enabled: false, start: '23:00', end: '07:00' }
})

function resetDraft() {
  draft.termStart = props.settings.termStart
  draft.termStartMode = props.settings.termStartMode || 'auto'
  draft.manualTermStart = props.settings.manualTermStart || props.settings.termStart
  draft.autoTermStart = props.settings.autoTermStart || props.settings.termStart
  draft.autoTermSource = props.settings.autoTermSource || ''
  draft.termCode = props.settings.termCode || ''
  draft.periods = props.settings.periods.map((period) => ({ ...period }))
  draft.reminderMinutes = { ...props.settings.reminderMinutes }
  draft.quietHours = { ...props.settings.quietHours }
}
watch(() => props.settings, resetDraft, { immediate: true })

const autoWeekHint = computed(() => {
  const key = draft.autoTermStart || draft.termStart
  return key ? formatDateWithWeekday(startOfWeek(key)) : '未设置'
})
const manualWeekHint = computed(() => {
  const key = draft.manualTermStart || draft.termStart
  return key ? formatDateWithWeekday(startOfWeek(key)) : '未设置'
})

const account = ref(ensureAccount())
const accountInitial = computed(() => (account.value.nickname || '本').slice(0, 1))
const notificationState = ref(notificationPermission())
const cloudReady = cloudAvailable()
const cloudBusy = ref(false)
const cloudMessage = ref('')

function settingsPayload() {
  return {
    termStartMode: draft.termStartMode,
    manualTermStart: startOfWeek(draft.manualTermStart || draft.termStart),
    autoTermStart: draft.autoTermStart,
    autoTermCode: draft.termCode,
    autoTermSource: draft.autoTermSource,
    termCode: draft.termCode,
    termStart: startOfWeek(draft.termStart),
    periods: draft.periods.map((period) => ({ ...period })),
    reminderMinutes: { ...draft.reminderMinutes },
    quietHours: { ...draft.quietHours }
  }
}
async function editNickname() {
  uni.showModal({
    title: '修改昵称',
    editable: true,
    placeholderText: account.value.nickname,
    success: (result) => {
      if (!result.confirm) return
      account.value = updateNickname(result.content)
    }
  })
}

async function wechatLogin() {
  try {
    await loginWithWechat()
    account.value = loadAccount() || ensureAccount()
    uni.showToast({ title: '微信登录成功', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message, icon: 'none', duration: 3000 })
  }
}

async function enableNotifications() {
  const result = await requestNotificationPermission()
  notificationState.value = result === 'granted' ? 'granted' : result === 'denied' ? 'denied' : 'unsupported'
  if (result === 'granted') uni.showToast({ title: '浏览器通知已开启', icon: 'success' })
  else if (result === 'denied') uni.showToast({ title: '通知被拒绝，请在浏览器设置中开启', icon: 'none' })
  else uni.showToast({ title: '当前端不支持浏览器通知', icon: 'none' })
}

async function backupToCloud() {
  if (cloudBusy.value) return
  cloudBusy.value = true
  cloudMessage.value = '正在备份…'
  try {
    const result = await backupSchedule(props.entries, settingsPayload())
    cloudMessage.value = '已备份 ' + result.count + ' 条日程'
    uni.showToast({ title: '云端备份完成', icon: 'success' })
  } catch (error) {
    cloudMessage.value = error.message
    uni.showToast({ title: error.message, icon: 'none', duration: 2800 })
  } finally {
    cloudBusy.value = false
  }
}
async function restoreFromCloud() {
  if (cloudBusy.value) return
  cloudBusy.value = true
  cloudMessage.value = '正在读取云端…'
  try {
    const data = await restoreSchedule()
    if (!data) {
      cloudMessage.value = '云端暂无备份'
      return
    }
    cloudMessage.value = '找到 ' + data.entries.length + ' 条日程，正在应用…'
    emit('restore', data)
  } catch (error) {
    cloudMessage.value = error.message
    uni.showToast({ title: error.message, icon: 'none', duration: 2800 })
  } finally {
    cloudBusy.value = false
  }
}

function addPeriod() {
  const last = draft.periods[draft.periods.length - 1]
  const index = (last?.index || 0) + 1
  const start = last?.end || '21:00'
  const startMinutes = timeToMinutes(start) ?? 21 * 60
  draft.periods.push({ index, start, end: minutesToTime(startMinutes + 45) })
}
function removePeriod(period) {
  if (draft.periods.length <= 1) {
    uni.showToast({ title: '至少保留一节', icon: 'none' })
    return
  }
  draft.periods = draft.periods.filter((item) => item.index !== period.index)
}
function resetPeriods() {
  draft.periods = XMU_PERIODS.map((period) => ({ ...period }))
  uni.showToast({ title: '已恢复教务处默认', icon: 'success' })
}
function copySource() {
  uni.setClipboardData({
    data: source.url,
    fail: () => uni.showToast({ title: '复制失败，请重试', icon: 'none' })
  })
}
function save() {
  const invalid = draft.periods.find((period) => {
    const start = timeToMinutes(period.start)
    const end = timeToMinutes(period.end)
    return start === null || end === null || end <= start
  })
  if (invalid) {
    uni.showToast({ title: `第${invalid.index}节时间无效`, icon: 'none' })
    return
  }
  emit('save', {
    termStartMode: draft.termStartMode,
    manualTermStart: startOfWeek(draft.manualTermStart || draft.termStart),
    autoTermStart: draft.autoTermStart,
    autoTermCode: draft.termCode,
    autoTermSource: draft.autoTermSource,
    termCode: draft.termCode,
    termStart: startOfWeek(draft.termStart),
    periods: draft.periods.map((period) => ({ ...period })),
    reminderMinutes: {
      class: Number(draft.reminderMinutes.class) || 0,
      exam: Number(draft.reminderMinutes.exam) || 0,
      event: Number(draft.reminderMinutes.event) || 0
    },
    quietHours: { ...draft.quietHours }
  })
}
</script>

<style lang="scss" scoped>
.settings-mask {
  position: fixed;
  inset: 0;
  z-index: 220;
  background: rgba(31, 43, 54, 0.42);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.settings-sheet {
  width: 100%;
  max-height: 90vh;
  background: $color-bg-page;
  border-radius: 24px 24px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 12px;
  background: $color-bg-card;
  border-bottom: 1px solid $color-border;
}
.settings-head__eyebrow {
  display: block;
  font-size: 10px;
  letter-spacing: 2px;
  color: $brand-color;
  font-weight: 700;
}
.settings-head__title {
  display: block;
  margin-top: 2px;
  font-size: 19px;
  font-weight: 750;
}
.settings-head__close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: $color-bg-soft;
  color: $color-text-secondary;
  font-size: 22px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
.settings-body {
  flex: 1;
  min-height: 0;
  padding: 16px 20px 8px;
  box-sizing: border-box;
}
.settings-block {
  margin-bottom: 16px;
  padding: 14px;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
}
.settings-block__title {
  display: block;
  font-size: 13px;
  font-weight: 750;
  color: $color-text-primary;
}
.settings-block__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.account-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}
.account-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: $brand-color;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}
.account-main {
  flex: 1;
  min-width: 0;
}
.account-name {
  display: block;
  font-size: 14px;
  font-weight: 750;
}
.account-meta {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  color: $color-text-secondary;
}
.term-mode {
  display: flex;
  gap: 8px;
  margin: 10px 0 8px;
}
.term-mode__item {
  flex: 1;
  padding: 8px 0;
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
.settings-picker,
.settings-input {
  margin-top: 8px;
  padding: 10px 12px;
  border: 1px solid $color-border;
  border-radius: 11px;
  background: $color-bg-soft;
  font-size: 13px;
  color: $color-text-primary;
}
.settings-note {
  display: block;
  margin-top: 8px;
  font-size: 10px;
  line-height: 1.7;
  color: $color-text-secondary;
  &.is-cloud {
    color: $brand-color;
    font-weight: 700;
  }
}
.settings-link {
  color: $brand-color;
  font-size: 11px;
  font-weight: 700;
}
.settings-source {
  display: block;
  margin-top: 10px;
  font-size: 10px;
  color: $color-text-secondary;
}
.settings-source-link {
  display: inline-block;
  margin-top: 4px;
  font-size: 11px;
  color: $brand-color;
  text-decoration: none;
}
.period-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
}
.period-row__index {
  width: 52px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  color: $color-text-regular;
}
.period-row__time {
  min-width: 64px;
  padding: 7px 9px;
  border: 1px solid $color-border;
  border-radius: 9px;
  background: $color-bg-soft;
  font-size: 12px;
  text-align: center;
}
.period-row__dash {
  color: $color-text-secondary;
  font-size: 11px;
}
.period-row__remove {
  margin-left: auto;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: $color-error-bg;
  color: $color-error;
  font-size: 14px;
  line-height: 1;
}
.settings-add {
  margin-top: 10px;
  padding: 7px 14px;
  border: 1px dashed $color-border;
  border-radius: 999px;
  color: $color-text-regular;
  font-size: 11px;
}
.settings-grid {
  display: flex;
  gap: 10px;
  margin-top: 8px;
  &.is-time {
    margin-top: 10px;
  }
}
.settings-field {
  flex: 1;
  min-width: 0;
  text {
    display: block;
    font-size: 10px;
    color: $color-text-secondary;
    margin-bottom: 4px;
  }
}
.settings-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 700;
  color: $color-text-primary;
}
.settings-switch {
  width: 40px;
  height: 22px;
  border-radius: 999px;
  background: $color-border;
  padding: 2px;
  box-sizing: border-box;
  transition: background 0.18s;
  view {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.18s;
  }
  &.on {
    background: $brand-color;
    view {
      transform: translateX(18px);
    }
  }
}
.settings-cloud {
  display: flex;
  gap: 10px;
  margin-top: 10px;
}
.settings-cloud__btn {
  flex: 1;
  padding: 10px 0;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-card;
  color: $brand-color;
  font-size: 12px;
  font-weight: 700;
  &[disabled] {
    opacity: 0.5;
  }
}
.settings-foot {
  display: flex;
  gap: 10px;
  padding: 12px 20px calc(14px + env(safe-area-inset-bottom));
  background: $color-bg-card;
  border-top: 1px solid $color-border;
}
.settings-btn {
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
}
@media (min-width: 900px) {
  .settings-mask {
    align-items: center;
  }
  .settings-sheet {
    width: 560px;
    max-height: 84vh;
    border-radius: 20px;
  }
}
</style>
