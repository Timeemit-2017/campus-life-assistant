<template>
  <view class="page schedule-page" :class="themeClass" :style="headerStyle">
    <view class="page-heading schedule-heading">
      <view class="schedule-heading__copy">
        <text class="page-heading__eyebrow">SCHEDULE</text>
        <text class="page-heading__title">日程课表</text>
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

    <ScheduleNext
      v-if="nextItem" :next-item="nextItem" :now="now"
      @edit="openEdit" @map="showOnMap" @navigate="navigate"
    />

    <view class="mode-tabs">
      <button
        v-for="tab in tabs" :key="tab.id"
        class="mode-tabs__item"
        :class="{ 'is-active': viewMode === tab.id }"
        :aria-pressed="viewMode === tab.id"
        @tap="viewMode = tab.id"
      >
        {{ tab.label }}
        <text v-if="tab.id === 'list' && activeEntries.length">{{ activeEntries.length }}</text>
        <text v-if="tab.id === 'archive' && archivedEntries.length">{{ archivedEntries.length }}</text>
      </button>
    </view>

    <ScheduleWeek
      v-if="viewMode === 'week'"
      :week-number="weekNumber" :week-range-label="weekRangeLabel"
      :dates="dates" :periods="settings.periods" :occurrences="weekOccurrences"
      :term-occurrences="termOccurrences"
      :selected-date="selectedDate" :now="now" :conflict-count="conflicts.length"
      @week="shiftWeek" @day="shiftDay" @today="goToday" @date="selectDate"
      @edit="openEdit" @extra="openExtra" @list="viewMode = 'list'"
    />
    <ScheduleMonth
      v-else-if="viewMode === 'month'" :selected-date="selectedDate"
      :entries="entries" :settings="settings" :shifts="shifts" :now="now"
      @today="goToday" @date="selectDate"
    />
    <ScheduleList
      v-else-if="viewMode === 'list'"
      :entries="activeEntries" :conflicts="conflicts" :settings="settings"
      @edit="openEdit" @add="chooseCreate" @sample="useSample"
    />
    <ScheduleArchive
      v-else
      :entries="archivedEntries" :settings="settings"
      @edit="openEdit" @back="viewMode = 'list'"
    />

    <ScheduleAgenda
      v-if="viewMode === 'week' || viewMode === 'month'"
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
      :default-date="selectedDate"
      @save="handleSave"
      @close="editorOpen = false"
      @delete="handleDelete"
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
import { computed, onUnmounted, ref } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import AppTabBar from '@/components/AppTabBar.vue'
import ScheduleNext from '@/components/schedule/ScheduleNext.vue'
import ScheduleList from '@/components/schedule/ScheduleList.vue'
import ScheduleArchive from '@/components/schedule/ScheduleArchive.vue'
import ScheduleWeek from '@/components/schedule/ScheduleWeek.vue'
import ScheduleMonth from '@/components/schedule/ScheduleMonth.vue'
import ScheduleAgenda from '@/components/schedule/ScheduleAgenda.vue'
import ScheduleEditor from '@/components/schedule/ScheduleEditor.vue'
import ScheduleShiftPanel from '@/components/schedule/ScheduleShiftPanel.vue'
import { useSchedule } from '@/composables/useSchedule'
import { useAppSettings } from '@/composables/useAppSettings'
import { consumeTabShortcut } from '@/utils/navigation'
import { holidayFor } from '@/utils/holidays'
import { addDays } from '@/utils/xmuSchedule'
import { useScheduleActions } from './useScheduleActions'

const { themeClass, headerStyle } = useAppSettings()
const schedule = useSchedule()
const {
  settings, entries, shifts, selectedDate, now, dates, weekNumber, weekRangeLabel, dayLabel,
  termStartLabel, weekOccurrences, dayOccurrences, termOccurrences, nextItem, reminder, conflicts,
  activeEntries, archivedEntries,
  reload, removeShift, selectDate, shiftWeek, goToday, startClock, stopClock
} = schedule
const {
  viewMode, editorOpen, editorMode, editorEntry, shiftOpen, shiftPresetIds,
  chooseCreate, openEdit, handleSave, handleDelete,
  dayClassIds, openShift, openShiftForItem, handleShift, openExtra, showOnMap, navigate, useSample
} = useScheduleActions(schedule)

const tabs = [
  { id: 'week', label: '课表' },
  { id: 'month', label: '月历' },
  { id: 'list', label: '清单' },
  { id: 'archive', label: '归档' }
]
const dismissedReminder = ref('')
const reminderKey = computed(() =>
  reminder.value ? `${reminder.value.item.id}:${reminder.value.item.date}` : ''
)
const showReminder = computed(
  () => Boolean(reminder.value) && reminderKey.value !== dismissedReminder.value
)
const selectedHoliday = computed(() => holidayFor(selectedDate.value))

function shiftDay(amount) {
  selectDate(addDays(selectedDate.value, amount))
}

onShow(() => {
  reload()
  startClock()
  const shortcut = consumeTabShortcut('schedule')
  if (shortcut?.date) selectDate(shortcut.date)
  else if (shortcut?.action === 'schedule') goToday()
})
onHide(stopClock)
onUnmounted(stopClock)
</script>

<style lang="scss" scoped src="./index.scss"></style>
