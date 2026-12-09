<template>
  <view class="page schedule-page">
    <view class="page-heading schedule-heading">
      <view class="schedule-heading__copy">
        <text class="page-heading__eyebrow">SCHEDULE</text>
        <text class="page-heading__title">日程课表</text>
        <text class="page-heading__desc">课程、考试与活动统一排期，并同步到校园地图。</text>
      </view>
      <view class="schedule-heading__actions">
        <button
          class="schedule-heading__action is-primary"
          @tap="importOpen = true"
        >
          导入课表
        </button>
        <button
          class="schedule-heading__action"
          @tap="settingsOpen = true"
        >
          学期校正
        </button>
      </view>
    </view>

    <view class="term-bar">
      <view class="term-bar__main">
        <text class="term-bar__week">第 {{ weekNumber }} 周</text>
        <text class="term-bar__range">{{ weekRangeLabel }}</text>
      </view>
      <text class="term-bar__start">开学：{{ termStartLabel }}</text>
    </view>

    <view
      v-if="showReminder"
      class="reminder-bar"
    >
      <view class="reminder-bar__body">
        <text class="reminder-bar__title">{{ reminder.title }}</text>
        <text class="reminder-bar__desc">
          {{ reminder.item.title }} · {{ reminder.label }}开始 · {{ reminder.item.place?.name || reminder.item.locationText || '未定位' }}
        </text>
      </view>
      <button
        class="reminder-bar__action"
        @tap="showOnMap(reminder.item)"
      >
        去地图
      </button>
      <button
        class="reminder-bar__dismiss"
        @tap="dismissedReminder = reminderKey"
      >
        知道了
      </button>
    </view>

    <view
      v-if="nextItem"
      class="next-card"
    >
      <view class="next-card__head">
        <text class="next-card__eyebrow">NEXT UP · {{ kindMeta(nextItem.kind).label }}</text>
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
          @tap="openEdit(nextItem)"
        >
          编辑
        </button>
        <button
          class="next-card__btn"
          :disabled="!nextItem.place"
          @tap="showOnMap(nextItem)"
        >
          地图查看
        </button>
        <button
          class="next-card__btn is-primary"
          :disabled="!nextItem.place"
          @tap="navigate(nextItem)"
        >
          去这里
        </button>
      </view>
    </view>

    <view class="mode-tabs">
      <button
        class="mode-tabs__item"
        :class="{ 'is-active': viewMode === 'week' }"
        @tap="viewMode = 'week'"
      >
        课表
      </button>
      <button
        class="mode-tabs__item"
        :class="{ 'is-active': viewMode === 'list' }"
        @tap="viewMode = 'list'"
      >
        清单
        <text v-if="entries.length">{{ entries.length }}</text>
      </button>
    </view>

    <template v-if="viewMode === 'week'">
      <view class="week-toolbar">
        <button
          class="week-toolbar__arrow"
          aria-label="上一周"
          @tap="shiftWeek(-1)"
        >
          ‹
        </button>
        <view class="week-toolbar__label">
          <text>第 {{ weekNumber }} 周</text>
          <text>{{ weekRangeLabel }}</text>
        </view>
        <button
          class="week-toolbar__arrow"
          aria-label="下一周"
          @tap="shiftWeek(1)"
        >
          ›
        </button>
        <button
          class="week-toolbar__today"
          @tap="goToday"
        >
          回到本周
        </button>
      </view>

      <WeekTimetable
        :dates="dates"
        :periods="settings.periods"
        :occurrences="weekOccurrences"
        :selected-date="selectedDate"
        :now="now"
        @select-date="selectDate"
        @select-entry="openEdit"
      />

      <view
        v-if="weekExtras.length"
        class="week-extra"
      >
        <view class="week-extra__head">
          <text class="week-extra__title">本周考试与活动</text>
          <button
            class="week-extra__more"
            @tap="viewMode = 'list'"
          >
            全部 ›
          </button>
        </view>
        <button
          v-for="item in weekExtras.slice(0, 6)"
          :key="'extra-' + item.id + item.date"
          class="week-extra__item"
          :class="'is-' + item.kind"
          @tap="openExtra(item)"
        >
          <text class="week-extra__kind">{{ kindMeta(item.kind).label }}</text>
          <text class="week-extra__name">{{ item.title }}</text>
          <text class="week-extra__meta">
            {{ formatDateWithWeekday(item.date) }} {{ item.allDay ? '全天' : item.startTime + '-' + item.endTime }}
          </text>
        </button>
      </view>

      <view
        v-if="conflicts.length"
        class="conflict-tip"
        @tap="viewMode = 'list'"
      >
        <text>有 {{ conflicts.length }} 处课程时间冲突</text>
        <text>查看清单 ›</text>
      </view>

      <ScheduleAgenda
        :label="dayLabel"
        :items="dayOccurrences"
        :now="now"
        @add="chooseCreate"
        @edit="openEdit"
        @map="showOnMap"
        @navigate="navigate"
      />
    </template>

    <template v-else>
      <view class="list-toolbar">
        <text class="list-toolbar__title">全部课程与日程</text>
        <view class="list-toolbar__actions">
          <button
            class="list-toolbar__btn"
            @tap="importOpen = true"
          >
            导入
          </button>
          <button
            class="list-toolbar__btn"
            @tap="useSample"
          >
            填入示例
          </button>
          <button
            class="list-toolbar__btn is-primary"
            @tap="chooseCreate"
          >
            + 新增
          </button>
        </view>
      </view>

      <view
        v-if="!entries.length"
        class="list-empty"
      >
        <text class="list-empty__title">还没有任何日程</text>
        <text class="list-empty__desc">可以手动新增课程，或先填入一套示例课表体验地图联动。</text>
        <view class="list-empty__actions">
          <button
            class="list-empty__btn"
            @tap="chooseCreate"
          >
            新增日程
          </button>
          <button
            class="list-empty__btn is-primary"
            @tap="useSample"
          >
            填入示例
          </button>
        </view>
      </view>

      <view
        v-for="entry in sortedEntries"
        :key="entry.id"
        class="entry-row"
        @tap="openEdit(entry)"
      >
        <text
          class="entry-row__kind"
          :class="'is-' + entry.kind"
        >
          {{ kindMeta(entry.kind).label }}
        </text>
        <view class="entry-row__body">
          <text class="entry-row__title">{{ entry.title }}</text>
          <text class="entry-row__meta">{{ entrySummary(entry) }}</text>
        </view>
        <text class="entry-row__arrow">›</text>
      </view>

      <view
        v-if="conflicts.length"
        class="conflict-panel"
      >
        <text class="conflict-panel__title">课程冲突</text>
        <text
          v-for="conflict in conflicts"
          :key="conflict.aId + conflict.bId"
          class="conflict-panel__item"
        >
          {{ conflict.aTitle }} / {{ conflict.bTitle }} · 周{{ weekdayShort[conflict.weekday - 1] }} {{ conflict.periodText }}
        </text>
      </view>
    </template>

    <button
      class="schedule-fab"
      aria-label="新增日程"
      @tap="chooseCreate"
    >
      +
    </button>

    <ScheduleEditor
      v-if="editorOpen && editorEntry"
      :entry="editorEntry"
      :settings="settings"
      :entries="entries"
      :mode="editorMode"
      @save="handleSave"
      @close="editorOpen = false"
      @delete="handleDelete"
    />

    <ScheduleSettingsPanel
      v-if="settingsOpen"
      :settings="settings"
      :entries="entries"
      @save="handleSettingsSave"
      @restore="handleRestore"
      @close="settingsOpen = false"
    />

    <ScheduleImportPanel
      v-if="importOpen"
      :settings="settings"
      @import="handleImport"
      @close="importOpen = false"
    />

    <AppTabBar current="schedule" />
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import AppTabBar from '@/components/AppTabBar.vue'
import WeekTimetable from '@/components/schedule/WeekTimetable.vue'
import ScheduleAgenda from '@/components/schedule/ScheduleAgenda.vue'
import ScheduleEditor from '@/components/schedule/ScheduleEditor.vue'
import ScheduleSettingsPanel from '@/components/schedule/ScheduleSettingsPanel.vue'
import ScheduleImportPanel from '@/components/schedule/ScheduleImportPanel.vue'
import { useSchedule } from '@/composables/useSchedule'
import { findPlaceById } from '@/utils/xmuMapData'
import { WEEKDAY_SHORT, formatCountdown, formatDateWithWeekday, periodWindow } from '@/utils/xmuSchedule'
import { consumeQuickAction, setStorage, STORAGE_KEYS } from '@/utils/storage'
import { openPlaceNavigation } from '@/utils/map'
import {
  createEntry,
  kindMeta,
  normalizeEntry,
  occurrenceStatus,
  weekdayLabel,
  weeksToText
} from '@/utils/schedule'

const {
  settings,
  entries,
  selectedDate,
  now,
  dates,
  weekNumber,
  weekRangeLabel,
  dayLabel,
  termStartLabel,
  weekOccurrences,
  dayOccurrences,
  nextItem,
  reminder,
  conflicts,
  reload,
  upsert,
  remove,
  fillSample,
  importEntries,
  restoreBackup,
  updateSettings,
  selectDate,
  shiftWeek,
  goToday,
  startClock,
  stopClock
} = useSchedule()

const viewMode = ref('week')
const editorOpen = ref(false)
const editorMode = ref('create')
const editorEntry = ref(null)
const settingsOpen = ref(false)
const importOpen = ref(false)
const dismissedReminder = ref('')
const weekdayShort = WEEKDAY_SHORT

const nextStatus = computed(() =>
  nextItem.value ? nextItem.value.status || occurrenceStatus(nextItem.value, now.value) : null
)
const nextStatusText = computed(() => {
  const status = nextStatus.value
  if (!status) return ''
  if (status.state === 'ongoing') return `进行中 · 还剩 ${status.minutesLeft} 分钟`
  if (status.state === 'upcoming') return `将在 ${formatCountdown(status.minutesUntil)}开始`
  return '已结束'
})
const reminderKey = computed(() =>
  reminder.value ? `${reminder.value.item.id}:${reminder.value.item.date}` : ''
)
const showReminder = computed(
  () => Boolean(reminder.value) && reminderKey.value !== dismissedReminder.value
)

const weekExtras = computed(() =>
  weekOccurrences.value
    .filter((item) => item.kind !== 'class')
    .sort(
      (a, b) =>
        String(a.date).localeCompare(String(b.date)) ||
        (a.startMinutes || 0) - (b.startMinutes || 0)
    )
)

const sortedEntries = computed(() => {
  const order = { class: 0, exam: 1, event: 2 }
  return [...entries.value].sort((a, b) => {
    if (order[a.kind] !== order[b.kind]) return order[a.kind] - order[b.kind]
    if (a.kind === 'class')
      return a.weekday - b.weekday || a.startPeriod - b.startPeriod || a.title.localeCompare(b.title, 'zh-CN')
    return (
      String(a.date).localeCompare(String(b.date)) ||
      String(a.startTime).localeCompare(String(b.startTime))
    )
  })
})

function openCreate(kind = 'class') {
  editorEntry.value = createEntry(kind, {}, new Date())
  editorMode.value = 'create'
  editorOpen.value = true
}
function chooseCreate() {
  uni.showActionSheet({
    itemList: ['新增课程', '新增考试', '新增活动'],
    success: (result) => openCreate(['class', 'exam', 'event'][result.tapIndex]),
    fail: () => {}
  })
}
function openEdit(item) {
  editorEntry.value = normalizeEntry({ ...item })
  editorMode.value = 'edit'
  editorOpen.value = true
}
function handleSave(entry) {
  const result = upsert(entry)
  if (!result.ok) {
    uni.showToast({ title: result.errors[0] || '保存失败', icon: 'none' })
    return
  }
  editorOpen.value = false
  if (result.entry.date) selectDate(result.entry.date)
  uni.showToast({ title: '已保存', icon: 'success' })
}
function openExtra(item) {
  selectDate(item.date)
  openEdit(item)
}

function handleDelete({ id }) {
  if (!remove(id)) return
  editorOpen.value = false
  uni.showToast({ title: '已删除', icon: 'success' })
}
function handleSettingsSave(patch) {
  if (!updateSettings(patch)) return
  settingsOpen.value = false
  uni.showToast({ title: '设置已保存', icon: 'success' })
}
function useSample() {
  if (fillSample()) uni.showToast({ title: '已填入示例课表', icon: 'success' })
  viewMode.value = 'week'
}
function handleRestore(payload) {
  if (!restoreBackup(payload)) return
  settingsOpen.value = false
  viewMode.value = 'week'
  uni.showToast({ title: '已从云端恢复', icon: 'success' })
}

function handleImport({ entries: imported, mode, target = 'class' }) {
  const result = importEntries(imported, mode, target)
  if (!result) {
    uni.showToast({ title: '导入失败，请重试', icon: 'none' })
    return
  }
  importOpen.value = false
  viewMode.value = 'week'
  if (target === 'exam') {
    const first = imported.find((entry) => entry.date)
    if (first?.date) selectDate(first.date)
  }
  const parts = [`导入 ${result.added} 条`]
  if (result.duplicates) parts.push(`跳过重复 ${result.duplicates} 条`)
  if (result.invalid) parts.push(`无效 ${result.invalid} 条`)
  uni.showToast({ title: parts.join('，'), icon: 'none', duration: 2600 })
}
function entrySummary(entry) {
  const location = entry.locationText || entry.placeName || '未定位'
  if (entry.kind === 'class') {
    const window = periodWindow(entry.startPeriod, entry.endPeriod, settings.value)
    const time = window ? ` ${window.startTime}-${window.endTime}` : ''
    return `${weekdayLabel(entry.weekday)} 第${entry.startPeriod}-${entry.endPeriod}节${time} · ${weeksToText(entry.weeks)} · ${location}`
  }
  const time = entry.allDay ? '全天' : `${entry.startTime}-${entry.endTime}`
  return `${entry.date} ${time} · ${location}`
}
function showOnMap(item) {
  const place = item.place || (item.placeId ? findPlaceById(item.placeId) : null)
  if (!place) {
    uni.showToast({ title: '未匹配到校园地点，无法在地图显示', icon: 'none' })
    return
  }
  if (place.campus) setStorage(STORAGE_KEYS.MAP_CAMPUS, place.campus)
  const saved =
    setStorage(STORAGE_KEYS.QUICK_ACTION, 'nextclass') &&
    setStorage(STORAGE_KEYS.SCHEDULE_FOCUS, item.id)
  if (!saved) {
    uni.showToast({ title: '打开地图失败，请重试', icon: 'none' })
    return
  }
  uni.switchTab({
    url: '/pages/map/index',
    fail: () => uni.showToast({ title: '页面打开失败，请重试', icon: 'none' })
  })
}
function navigate(item) {
  const place = item.place || (item.placeId ? findPlaceById(item.placeId) : null)
  if (!place) {
    uni.showToast({ title: '未匹配到校园地点，无法导航', icon: 'none' })
    return
  }
  openPlaceNavigation(place)
}

onShow(() => {
  reload()
  startClock()
  if (consumeQuickAction('schedule') === 'schedule') goToday()
})
onHide(stopClock)
onUnmounted(stopClock)
</script>

<style lang="scss" scoped src="./index.scss"></style>
