<template>
  <view
    class="editor-mask"
    @tap.self="$emit('close')"
  >
    <view class="editor-sheet" @tap.stop>
      <view class="editor-head">
        <view class="editor-head__copy">
          <text class="editor-head__eyebrow">{{ mode === 'create' ? 'NEW' : 'EDIT' }}</text>
          <text class="editor-head__title">
            {{ mode === 'create' ? '新增日程' : '编辑日程' }}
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
        <view class="editor-content">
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

        <SchedulePlaceField :draft="draft" />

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
                <view class="field__picker">第 {{ draft.startPeriod }} 节 ▾</view>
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
                <view class="field__picker">第 {{ draft.endPeriod }} 节 ▾</view>
              </picker>
            </view>
          </view>
          <text class="field__hint">{{ periodSummary }}</text>
        </template>

        <template v-else>
          <view class="field-grid">
            <view class="field">
              <text class="field__label">日期</text>
              <!-- #ifdef H5 -->
              <button
                class="plain-button field__picker"
                @tap="pickDateH5"
              >
                {{ draft.date }} ▾
              </button>
              <!-- #endif -->
              <!-- #ifndef H5 -->
              <picker
                mode="date"
                :value="draft.date"
                @change="draft.date = $event.detail.value"
              >
                <view class="field__picker">{{ draft.date }} ▾</view>
              </picker>
              <!-- #endif -->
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
            <EventOptions :draft="draft" />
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
            class="editor-message"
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
            class="editor-message"
            v-for="error in errors"
            :key="error"
          >
            · {{ error }}
          </text>
        </view>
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
          v-if="mode === 'edit' && draft.kind === 'event'"
          class="editor-btn"
          @tap="toggleArchive"
        >
          {{ draft.archived ? '恢复' : '归档' }}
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
import { useScheduleEditor } from '@/composables/useScheduleEditor'
import SchedulePlaceField from './SchedulePlaceField.vue'
import EventOptions from './EventOptions.vue'

const props = defineProps({
  entry: { type: Object, required: true },
  settings: { type: Object, required: true },
  entries: { type: Array, default: () => [] },
  mode: { type: String, default: 'create' },
  defaultDate: { type: String, default: '' }
})
const emit = defineEmits(['save', 'close', 'delete'])

const {
  draft, weeksInput, submitted, errors, conflicts, kindOptions, weekdayLabels, weekdayShort,
  eventColors, periodOptions, startPeriodIndex, endPeriodIndex, weekdayIndex, periodSummary,
  switchKind, applyWeeks, onWeekdayChange, onStartPeriodChange, onEndPeriodChange,
  toggleAllDay, save, confirmDelete, toggleArchive, pickDateH5
} = useScheduleEditor(props, emit)
</script>

<style lang="scss" scoped src="./ScheduleEditor.scss"></style>
