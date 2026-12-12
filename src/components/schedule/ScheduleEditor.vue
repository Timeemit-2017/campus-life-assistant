<template>
  <view
    class="editor-mask"
    @tap.self="$emit('close')"
  >
    <view class="editor-sheet">
      <view class="editor-head">
        <view class="editor-head__copy">
          <text class="editor-head__eyebrow">{{ mode === 'edit' ? 'EDIT' : 'NEW' }}</text>
          <text class="editor-head__title">
            {{ mode === 'edit' ? '编辑日程' : '新增日程' }}
          </text>
        </view>
        <button
          class="plain-button editor-head__close"
          aria-label="关闭编辑器"
          @tap="$emit('close')"
        >
          ×
        </button>
      </view>

      <scroll-view
        class="editor-body"
        scroll-y
      >
        <view
          v-if="mode === 'create'"
          class="kind-tabs"
        >
          <button
            v-for="item in kindOptions"
            :key="item.key"
            class="kind-tabs__item"
            :class="{ 'is-active': draft.kind === item.key }"
            @tap="switchKind(item.key)"
          >
            {{ item.label }}
          </button>
        </view>

        <view class="field">
          <text class="field__label">名称</text>
          <input
            v-model="draft.title"
            class="field__input"
            name="schedule-field"
            maxlength="30"
            :placeholder="draft.kind === 'class' ? '如：高等数学 A' : draft.kind === 'exam' ? '如：数据结构期末考试' : '如：社团例会'"
          />
        </view>

        <view
          v-if="draft.kind === 'class'"
          class="field"
        >
          <text class="field__label">教师（可选）</text>
          <input
            v-model="draft.teacher"
            class="field__input"
            name="schedule-field"
            maxlength="20"
            placeholder="如：陈老师"
          />
        </view>

        <view class="field">
          <text class="field__label">{{ draft.kind === 'class' ? '上课地点' : draft.kind === 'exam' ? '考试地点' : '活动地点（可选）' }}</text>
          <input
            v-model="draft.locationText"
            class="field__input"
            name="schedule-field"
            maxlength="40"
            placeholder="如：群贤二 404"
          />
          <view class="quick-places">
            <button
              v-for="place in quickPlaces"
              :key="place"
              class="quick-places__item"
              @tap="draft.locationText = place"
            >
              {{ place }}
            </button>
          </view>
          <view
            class="match-hint"
            :class="{ 'is-matched': placePreview }"
          >
            <template v-if="placePreview">
              已匹配：{{ placePreview.placeName }} · {{ placePreview.campus === 'xiangan' ? '翔安校区' : '思明校区' }}
            </template>
            <template v-else-if="draft.locationText">
              未匹配到校园地点，仍可保存，但不会显示在地图上
            </template>
            <template v-else>
              填写地点后会自动匹配校园 POI，用于地图落点与导航
            </template>
          </view>
        </view>

        <template v-if="draft.kind === 'class'">
          <view class="field-grid">
            <view class="field">
              <text class="field__label">星期</text>
              <picker
                mode="selector"
                :range="weekdayLabels"
                :value="weekdayIndex"
                @change="onWeekdayChange"
              >
                <view class="field__picker">{{ weekdayLabels[weekdayIndex] }} ▾</view>
              </picker>
            </view>
            <view class="field">
              <text class="field__label">周次</text>
              <input
                v-model="weeksInput"
                class="field__input"
                name="schedule-field"
                placeholder="1-16 或 1-8,10-16"
                @blur="applyWeeks"
              />
            </view>
          </view>
          <view class="field-grid">
            <view class="field">
              <text class="field__label">开始节次</text>
              <picker
                mode="selector"
                :range="periodOptions"
                :value="startPeriodIndex"
                @change="onStartPeriodChange"
              >
                <view class="field__picker">{{ periodOptions[startPeriodIndex] }} ▾</view>
              </picker>
            </view>
            <view class="field">
              <text class="field__label">结束节次</text>
              <picker
                mode="selector"
                :range="periodOptions"
                :value="endPeriodIndex"
                @change="onEndPeriodChange"
              >
                <view class="field__picker">{{ periodOptions[endPeriodIndex] }} ▾</view>
              </picker>
            </view>
          </view>
          <text class="field__hint">{{ periodSummary }}</text>
        </template>

        <template v-else>
          <view class="field-grid">
            <view class="field">
              <text class="field__label">日期</text>
              <picker
                mode="date"
                :value="draft.date"
                @change="draft.date = $event.detail.value"
              >
                <view class="field__picker">{{ draft.date }} ▾</view>
              </picker>
            </view>
            <view
              v-if="draft.kind === 'event'"
              class="field"
            >
              <text class="field__label">全天</text>
              <button
                class="field__switch"
                :class="{ 'is-on': draft.allDay }"
                @tap="toggleAllDay"
              >
                <view class="field__switch-dot" />
                <text>{{ draft.allDay ? '是' : '否' }}</text>
              </button>
            </view>
          </view>
          <view
            v-if="!(draft.kind === 'event' && draft.allDay)"
            class="field-grid"
          >
            <view class="field">
              <text class="field__label">开始时间</text>
              <picker
                mode="time"
                :value="draft.startTime"
                @change="draft.startTime = $event.detail.value"
              >
                <view class="field__picker">{{ draft.startTime }} ▾</view>
              </picker>
            </view>
            <view class="field">
              <text class="field__label">结束时间</text>
              <picker
                mode="time"
                :value="draft.endTime"
                @change="draft.endTime = $event.detail.value"
              >
                <view class="field__picker">{{ draft.endTime }} ▾</view>
              </picker>
            </view>
          </view>
          <view
            v-if="draft.kind === 'event'"
            class="field"
          >
            <text class="field__label">重复</text>
            <button
              class="field__switch"
              :class="{ 'is-on': draft.repeatWeekly }"
              @tap="draft.repeatWeekly = !draft.repeatWeekly"
            >
              <view class="field__switch-dot" />
              <text>{{ draft.repeatWeekly ? '每周重复' : '仅一次' }}</text>
            </button>
          </view>
          <view
            v-if="draft.kind === 'event'"
            class="field"
          >
            <text class="field__label">颜色</text>
            <view class="color-row">
              <button
                v-for="color in eventColors"
                :key="color"
                class="color-dot"
                :class="{ 'is-active': draft.color === color }"
                :style="{ backgroundColor: color }"
                :aria-label="'选择颜色 ' + color"
                @tap="draft.color = color"
              />
            </view>
          </view>
        </template>

        <view class="field">
          <text class="field__label">提前提醒（分钟）</text>
          <input
            v-model.number="draft.reminderMinutes"
            class="field__input"
            name="schedule-reminder"
            type="number"
            placeholder="留空使用默认：课程/考试 30，活动 15"
          />
          <text class="field__hint">填 0 表示不提醒；考试仍会额外提前一天提醒。</text>
        </view>

        <view class="field">
          <text class="field__label">备注（可选）</text>
          <textarea
            v-model="draft.note"
            class="field__textarea"
            name="schedule-note"
            maxlength="80"
            auto-height
            placeholder="补充说明"
          />
        </view>

        <view
          v-if="conflicts.length"
          class="editor-warn"
        >
          <text
            v-for="conflict in conflicts"
            :key="conflict.aId + conflict.bId"
          >
            与「{{ conflict.aId === draft.id ? conflict.bTitle : conflict.aTitle }}」在周{{ weekdayShort[conflict.weekday - 1] }} {{ conflict.periodText }} 时间冲突
          </text>
        </view>

        <view
          v-if="submitted && errors.length"
          class="editor-errors"
        >
          <text
            v-for="error in errors"
            :key="error"
          >
            · {{ error }}
          </text>
        </view>
      </scroll-view>

      <view class="editor-foot">
        <button
          v-if="mode === 'edit'"
          class="editor-btn is-danger"
          @tap="confirmDelete"
        >
          删除
        </button>
        <button
          class="editor-btn"
          @tap="$emit('close')"
        >
          取消
        </button>
        <button
          class="editor-btn is-primary"
          @tap="save"
        >
          保存
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { XMU_PLACES } from '@/utils/xmuMapData'
import {
  WEEKDAY_LABELS,
  WEEKDAY_SHORT,
  createDefaultSettings,
  normalizePeriods,
  periodRangeLabel
} from '@/utils/xmuSchedule'
import {
  EVENT_COLORS,
  conflictsFor,
  createEntry,
  matchPlace,
  normalizeEntry,
  normalizeWeeks,
  validateEntry,
  weeksToText
} from '@/utils/schedule'

const props = defineProps({
  entry: { type: Object, required: true },
  settings: { type: Object, default: () => createDefaultSettings() },
  entries: { type: Array, default: () => [] },
  mode: { type: String, default: 'create' }
})
const emit = defineEmits(['save', 'close', 'delete'])

const kindOptions = [
  { key: 'class', label: '课程' },
  { key: 'exam', label: '考试' },
  { key: 'event', label: '活动' }
]
const weekdayLabels = WEEKDAY_LABELS
const weekdayShort = WEEKDAY_SHORT
const eventColors = EVENT_COLORS
const quickPlaces = ['群贤二 404', '庄汉水楼（南强二）301', '海韵教学楼 201', '德旺图书馆']

const draft = reactive({})
const weeksInput = ref(weeksToText(props.entry?.weeks))
const submitted = ref(false)

function replaceDraft(next) {
  const normalized = normalizeEntry(next) || createEntry('class')
  for (const key of Object.keys(draft)) delete draft[key]
  Object.assign(draft, normalized)
  weeksInput.value = weeksToText(draft.weeks)
}

watch(
  () => props.entry,
  (entry) => {
    submitted.value = false
    replaceDraft(entry)
  },
  { immediate: true }
)

const periods = computed(() =>
  normalizePeriods(props.settings?.periods?.length ? props.settings.periods : createDefaultSettings().periods)
)
const periodOptions = computed(() =>
  periods.value.map((period) => `第${period.index}节 ${period.start}-${period.end}`)
)
const startPeriodIndex = computed(() => {
  const index = periods.value.findIndex((period) => period.index === draft.startPeriod)
  return index < 0 ? 0 : index
})
const endPeriodIndex = computed(() => {
  const index = periods.value.findIndex((period) => period.index === draft.endPeriod)
  return index < 0 ? startPeriodIndex.value : index
})
const weekdayIndex = computed(() => Math.max(0, Number(draft.weekday || 1) - 1))
const periodSummary = computed(() => {
  const start = periods.value[startPeriodIndex.value]
  const end = periods.value[endPeriodIndex.value] || start
  if (!start || !end) return ''
  return `${periodRangeLabel(start.index, end.index)} · ${start.start}-${end.end}`
})

const placePreview = computed(() => matchPlace(draft.locationText, XMU_PLACES))
const normalizedDraft = computed(() =>
  normalizeEntry({
    ...draft,
    weeks: normalizeWeeks(weeksInput.value)
  })
)
const errors = computed(() => validateEntry(normalizedDraft.value, props.settings))
const conflicts = computed(() =>
  normalizedDraft.value?.kind === 'class'
    ? conflictsFor(normalizedDraft.value, props.entries)
    : []
)

function switchKind(kind) {
  if (props.mode === 'edit' || draft.kind === kind) return
  submitted.value = false
  replaceDraft(
    createEntry(
      kind,
      {
        id: draft.id,
        title: draft.title,
        locationText: draft.locationText,
        note: draft.note
      },
      new Date()
    )
  )
}
function applyWeeks() {
  draft.weeks = normalizeWeeks(weeksInput.value)
  weeksInput.value = weeksToText(draft.weeks)
}
function onWeekdayChange(event) {
  draft.weekday = Number(event.detail.value) + 1
}
function onStartPeriodChange(event) {
  const period = periods.value[Number(event.detail.value)]
  if (!period) return
  draft.startPeriod = period.index
  if (Number(draft.endPeriod) < period.index) draft.endPeriod = period.index
}
function onEndPeriodChange(event) {
  const period = periods.value[Number(event.detail.value)]
  if (!period) return
  if (period.index < Number(draft.startPeriod)) {
    draft.startPeriod = period.index
    draft.endPeriod = period.index
    return
  }
  draft.endPeriod = period.index
}
function toggleAllDay() {
  draft.allDay = !draft.allDay
  if (draft.allDay) {
    draft.startTime = '00:00'
    draft.endTime = '23:59'
  } else if (draft.startTime === '00:00' || draft.endTime === '23:59') {
    draft.startTime = '19:00'
    draft.endTime = '20:30'
  }
}
function save() {
  submitted.value = true
  applyWeeks()
  const entry = normalizedDraft.value
  const problems = validateEntry(entry, props.settings)
  if (problems.length) {
    uni.showToast({ title: problems[0], icon: 'none' })
    return
  }
  if (conflicts.value.length) {
    const conflict = conflicts.value[0]
    const opponent = conflict.aId === entry.id ? conflict.bTitle : conflict.aTitle
    uni.showModal({
      title: '时间冲突',
      content: `与「${opponent}」在周${weekdayShort[conflict.weekday - 1]} ${conflict.periodText} 重叠，仍要保存吗？`,
      success: (result) => {
        if (result.confirm) emit('save', entry)
      }
    })
    return
  }
  emit('save', entry)
}
function confirmDelete() {
  uni.showModal({
    title: '删除日程',
    content: `确定删除「${draft.title || '未命名'}」吗？`,
    success: (result) => {
      if (result.confirm) emit('delete', { id: draft.id })
    }
  })
}
</script>

<style lang="scss" scoped>
.editor-mask {
  position: fixed;
  inset: 0;
  z-index: 220;
  background: rgba(31, 43, 54, 0.42);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.editor-sheet {
  width: 100%;
  max-height: 90vh;
  background: $color-bg-page;
  border-radius: 24px 24px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.editor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 12px;
  background: $color-bg-card;
  border-bottom: 1px solid $color-border;
}
.editor-head__eyebrow {
  display: block;
  font-size: 10px;
  letter-spacing: 2px;
  color: $brand-color;
  font-weight: 700;
}
.editor-head__title {
  display: block;
  margin-top: 2px;
  font-size: 19px;
  font-weight: 750;
}
.editor-head__close {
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
.editor-body {
  flex: 1;
  min-height: 0;
  padding: 16px 20px 8px;
  box-sizing: border-box;
}
.kind-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}
.kind-tabs__item {
  flex: 1;
  padding: 9px 0;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 13px;
  font-weight: 700;
  &.is-active {
    background: $brand-color;
    border-color: $brand-color;
    color: #fff;
  }
}
.field {
  margin-bottom: 14px;
}
.field__label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 700;
  color: $color-text-regular;
}
.field__input,
.field__picker,
.field__textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 11px 12px;
  border: 1px solid $color-border;
  border-radius: 12px;
  background: $color-bg-card;
  font-size: 14px;
  color: $color-text-primary;
  line-height: 1.5;
}
.field__textarea {
  min-height: 62px;
}
.field__picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: $color-text-primary;
}
.field__hint {
  display: block;
  margin-top: -6px;
  margin-bottom: 12px;
  font-size: 11px;
  color: $brand-color;
}
.field-grid {
  display: flex;
  gap: 10px;
  .field {
    flex: 1;
    min-width: 0;
  }
}
.field__switch {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 12px;
  border: 1px solid $color-border;
  border-radius: 12px;
  background: $color-bg-card;
  font-size: 13px;
  color: $color-text-regular;
}
.field__switch.is-on {
  border-color: $brand-color;
  color: $brand-deep;
  background: $brand-color-light;
}
.field__switch-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: $color-border;
}
.field__switch.is-on .field__switch-dot {
  background: $brand-color;
}
.quick-places {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.quick-places__item {
  padding: 4px 9px;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 10px;
}
.match-hint {
  margin-top: 7px;
  padding: 7px 10px;
  border-radius: 9px;
  background: $color-warning-bg;
  color: $color-warning;
  font-size: 11px;
  line-height: 1.6;
  &.is-matched {
    background: $color-success-bg;
    color: $color-success;
  }
}
.color-row {
  display: flex;
  gap: 10px;
}
.color-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid transparent;
  &.is-active {
    border-color: $color-text-primary;
    box-shadow: 0 0 0 2px $color-bg-card inset;
  }
}
.editor-warn {
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: $color-warning-bg;
  color: $color-warning;
  font-size: 11px;
  line-height: 1.7;
  text {
    display: block;
  }
}
.editor-errors {
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: $color-error-bg;
  color: $color-error;
  font-size: 11px;
  line-height: 1.7;
  text {
    display: block;
  }
}
.editor-foot {
  display: flex;
  gap: 10px;
  padding: 12px 20px calc(14px + env(safe-area-inset-bottom));
  background: $color-bg-card;
  border-top: 1px solid $color-border;
}
.editor-btn {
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
  &.is-danger {
    flex: 0 0 auto;
    padding: 11px 16px;
    border-color: $color-error-bg;
    background: $color-error-bg;
    color: $color-error;
  }
}
@media (min-width: 900px) {
  .editor-mask {
    align-items: center;
  }
  .editor-sheet {
    width: 540px;
    max-height: 84vh;
    border-radius: 20px;
  }
}
</style>
