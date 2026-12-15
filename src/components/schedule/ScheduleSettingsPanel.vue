<template>
  <view
    class="settings-mask"
    @tap.self="$emit('close')"
  >
    <view class="settings-sheet">
      <view class="settings-head">
        <text class="settings-head__title">日程与账号设置</text>
        <button
          class="plain-button settings-head__close"
          aria-label="关闭设置"
          @tap="$emit('close')"
        >
          ×
        </button>
      </view>

      <view class="tabs">
        <button
          v-for="(label, key) in tabs"
          :key="key"
          :class="{ 'is-active': tab === key }"
          @tap="tab = key"
        >
          {{ label }}
        </button>
      </view>
      <scroll-view v-show="tab === 'term'" class="settings-body" scroll-y>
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

      </scroll-view>
      <scroll-view v-show="tab === 'reminder'" class="settings-body" scroll-y>
        <ReminderSettings
          :minutes="draft.reminderMinutes"
          :quiet="draft.quietHours"
          @change-minutes="(key, value) => draft.reminderMinutes[key] = value"
          @change-quiet="(key, value) => draft.quietHours[key] = value"
        />
      </scroll-view>
      <scroll-view v-show="tab === 'account'" class="settings-body" scroll-y>
        <AccountSettings :settings="settings" :entries="entries" @restore="emit('restore', $event)" />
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
import AccountSettings from './AccountSettings.vue'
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
import ReminderSettings from './ReminderSettings.vue'

const props = defineProps({
  settings: { type: Object, default: () => createDefaultSettings() },
  entries: { type: Array, default: () => [] }
})
const emit = defineEmits(['save', 'close', 'restore'])

const tabs = { term: '学期与节次', reminder: '提醒', account: '账号与数据' }
const tab = ref('term')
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
    tab.value = 'term'
    uni.showToast({ title: `第${invalid.index}节时间无效`, icon: 'none' })
    return
  }
  const settings = settingsPayload()
  for (const key of Object.keys(settings.reminderMinutes)) {
    settings.reminderMinutes[key] = Number(settings.reminderMinutes[key]) || 0
  }
  emit('save', settings)
}
</script>

<style lang="scss" scoped src="./settingsPanel.scss"></style>
