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
      <text class="term-bar__start">开学（{{ settings.termStartMode === 'auto' ? '自动' : '手动' }}）：{{ termStartLabel }}</text>
    </view>

    <view
      v-if="selectedHoliday"
      class="holiday-bar"
      :class="{ 'is-workday': !selectedHoliday.off }"
    >
      <text class="holiday-bar__title">
        {{ selectedHoliday.off ? selectedHoliday.name : selectedHoliday.name + ' · 调休上班' }}
      </text>
      <text class="holiday-bar__desc">
        {{ selectedHoliday.off ? '法定节假日，课程与提醒以学校通知为准' : '调休上班日，按当天课表执行' }}
      </text>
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
          :disabled="!nextItem.place || travelLoading"
          @tap="estimateTravel"
        >
          {{ travelLoading ? '定位中…' : '出行建议' }}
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
      <view
        v-if="travelAdvice"
        class="next-card__travel"
      >
        <text class="next-card__travel-main">距你约 {{ travelAdvice.meters }} 米 · 步行约 {{ travelAdvice.minutes }} 分钟</text>
        <text
          class="next-card__travel-status"
          :class="{ 'is-urgent': travelAdvice.urgent }"
        >
          {{ travelAdvice.urgent ? '建议现在出发' : '时间较充足' }}
        </text>
        <text class="next-card__travel-note">按直线距离估算，实际以地图路线为准</text>
      </view>
    </view>

    <view class="mode-tabs">
      <button
        class="mode-tabs__item"
        :class="{ 'is-active': viewMode === 'week' }"
        @tap="switchView('week')"
      >
        课表
      </button>
      <button
        class="mode-tabs__item"
        :class="{ 'is-active': viewMode === 'month' }"
        @tap="switchView('month')"
      >
        月历
      </button>
      <button
        class="mode-tabs__item"
        :class="{ 'is-active': viewMode === 'list' }"
        @tap="switchView('list')"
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
        @shift-day="openShift(dayClassIds)"
        @shift="openShiftForItem"
      />
    </template>

    <template v-else-if="viewMode === 'month'">
      <view class="month-toolbar">
        <button
          class="month-toolbar__arrow"
          aria-label="上个月"
          @tap="shiftMonthView(-1)"
        >
          ‹
        </button>
        <view class="month-toolbar__label">
          <text class="month-toolbar__month">{{ monthLabelText }}</text>
          <text class="month-toolbar__hint">点日期查看当日日程</text>
        </view>
        <button
          class="month-toolbar__arrow"
          aria-label="下个月"
          @tap="shiftMonthView(1)"
        >
          ›
        </button>
        <button
          class="month-toolbar__today"
          @tap="goCurrentMonth"
        >
          本月
        </button>
      </view>

      <MonthCalendar
        :dates="monthDates"
        :month-key="monthAnchor"
        :selected-date="selectedDate"
        :counts="monthCounts"
        :now="now"
        @select-date="selectMonthDate"
      />

      <ScheduleAgenda
        :label="dayLabel"
        :items="dayOccurrences"
        :now="now"
        @add="chooseCreate"
        @edit="openEdit"
        @map="showOnMap"
        @navigate="navigate"
        @shift-day="openShift(dayClassIds)"
        @shift="openShiftForItem"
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

    <ScheduleShiftPanel
      v-if="shiftOpen"
      :source-date="selectedDate"
      :items="dayOccurrences"
      :shifts="shifts"
      :entries="entries"
      :preset-ids="shiftPresetIds"
      :now="now"
      @apply="handleShift"
      @remove="removeShift"
      @close="shiftOpen = false"
    />

    <AppTabBar current="schedule" />
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import AppTabBar from '@/components/AppTabBar.vue'
import WeekTimetable from '@/components/schedule/WeekTimetable.vue'
import ScheduleAgenda from '@/components/schedule/ScheduleAgenda.vue'
import MonthCalendar from '@/components/schedule/MonthCalendar.vue'
import ScheduleEditor from '@/components/schedule/ScheduleEditor.vue'
import ScheduleSettingsPanel from '@/components/schedule/ScheduleSettingsPanel.vue'
import ScheduleImportPanel from '@/components/schedule/ScheduleImportPanel.vue'
import ScheduleShiftPanel from '@/components/schedule/ScheduleShiftPanel.vue'
import { useSchedule } from '@/composables/useSchedule'
import { findPlaceById } from '@/utils/xmuMapData'
import {
  WEEKDAY_SHORT,
  formatCountdown,
  formatDateWithWeekday,
  monthLabel,
  monthMatrixDates,
  periodWindow,
  shiftMonth
} from '@/utils/xmuSchedule'
import { consumeQuickAction, setStorage, STORAGE_KEYS } from '@/utils/storage'
import { openPlaceNavigation, walkingEstimate } from '@/utils/map'
import { holidayFor } from '@/utils/holidays'
import {
  createEntry,
  kindMeta,
  normalizeEntry,
  occurrenceStatus,
  occurrencesOn,
  weekdayLabel,
  weeksToText
} from '@/utils/schedule'

const {
  settings,
  entries,
  shifts,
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
  addShift,
  removeShift,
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
const monthAnchor = ref(selectedDate.value.slice(0, 7))
const travelAdvice = ref(null)
const travelLoading = ref(false)
const editorOpen = ref(false)
const editorMode = ref('create')
const editorEntry = ref(null)
const settingsOpen = ref(false)
const importOpen = ref(false)
const shiftOpen = ref(false)
const shiftPresetIds = ref([])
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
const selectedHoliday = computed(() => holidayFor(selectedDate.value))

const weekExtras = computed(() =>
  weekOccurrences.value
    .filter((item) => item.kind !== 'class')
    .sort(
      (a, b) =>
        String(a.date).localeCompare(String(b.date)) ||
        (a.startMinutes || 0) - (b.startMinutes || 0)
    )
)

const monthDates = computed(() => monthMatrixDates(monthAnchor.value))
const monthLabelText = computed(() => monthLabel(monthAnchor.value))
const monthCounts = computed(() => {
  const map = {}
  for (const key of monthDates.value) {
    const items = occurrencesOn(key, entries.value, settings.value, shifts.value)
    map[key] = {
      class: items.filter((item) => item.kind === 'class').length,
      exam: items.filter((item) => item.kind === 'exam').length,
      event: items.filter((item) => item.kind === 'event').length
    }
  }
  return map
})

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
const dayClassIds = computed(() =>
  dayOccurrences.value.filter((item) => item.kind === 'class').map((item) => item.id)
)

function openShift(presetIds = []) {
  const ids = presetIds.length ? presetIds : dayClassIds.value
  if (!ids.length) {
    uni.showToast({ title: '当前日期没有可调课程', icon: 'none' })
    return
  }
  shiftPresetIds.value = ids
  shiftOpen.value = true
}
function openShiftForItem(item) {
  openShift([item.id])
}
function handleShift({ mode, sourceDate, targetDate, classIds }) {
  if (!addShift({ mode, sourceDate, targetDate, classIds })) return
  shiftOpen.value = false
  selectDate(targetDate)
  viewMode.value = 'week'
  uni.showToast({
    title: `${mode === 'move' ? '移动' : '复制'} ${classIds.length} 门课程`,
    icon: 'success'
  })
}

function openExtra(item) {
  selectDate(item.date)
  openEdit(item)
}

function switchView(mode) {
  if (mode === 'month') monthAnchor.value = selectedDate.value.slice(0, 7)
  travelAdvice.value = null
  viewMode.value = mode
}
function shiftMonthView(amount) {
  monthAnchor.value = shiftMonth(monthAnchor.value, amount)
  selectDate(`${monthAnchor.value}-01`)
  travelAdvice.value = null
}
function goCurrentMonth() {
  const today = new Date()
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  monthAnchor.value = key
  goToday()
  travelAdvice.value = null
}
function selectMonthDate(key) {
  if (key.slice(0, 7) !== monthAnchor.value) monthAnchor.value = key.slice(0, 7)
  selectDate(key)
  travelAdvice.value = null
}

function estimateTravel() {
  const item = nextItem.value
  if (!item?.place) {
    uni.showToast({ title: '该日程未匹配到校园地点', icon: 'none' })
    return
  }
  if (travelLoading.value) return
  travelLoading.value = true
  uni.getLocation({
    type: 'gcj02',
    success: (result) => {
      const estimate = walkingEstimate(
        { lat: result.latitude, lng: result.longitude },
        item.place
      )
      if (!estimate) {
        uni.showToast({ title: '距离估算失败', icon: 'none' })
        return
      }
      const status = nextStatus.value
      const urgent =
        status?.state === 'upcoming' && status.minutesUntil <= estimate.minutes + 5
      travelAdvice.value = { ...estimate, urgent, title: item.title }
    },
    fail: () => {
      uni.showToast({ title: '定位失败，请检查定位权限', icon: 'none' })
    },
    complete: () => {
      travelLoading.value = false
    }
  })
}

watch(nextItem, () => {
  travelAdvice.value = null
})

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

function handleImport({ entries: imported, mode, target = 'class', meta = null }) {
  const result = importEntries(imported, mode, target)
  if (!result) {
    uni.showToast({ title: '导入失败，请重试', icon: 'none' })
    return
  }
  let termUpdated = false
  if (meta?.termStart) {
    const autoMode = settings.value.termStartMode === 'auto'
    termUpdated = updateSettings({
      autoTermStart: meta.termStart,
      autoTermCode: meta.semester || settings.value.autoTermCode,
      autoTermSource: 'ICS'
    }) && autoMode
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
  if (termUpdated) parts.push('已更新开学日期')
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
