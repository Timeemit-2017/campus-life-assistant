<template>
  <view
    class="import-mask"
    @tap.self="$emit('close')"
  >
    <view class="import-sheet">
      <view class="import-head">
        <view>
          <text class="import-head__eyebrow">COURSE IMPORT</text>
          <text class="import-head__title">从教务系统导入课表</text>
        </view>
        <button
          class="plain-button import-head__close"
          aria-label="关闭导入面板"
          @tap="$emit('close')"
        >
          ×
        </button>
      </view>

      <scroll-view
        class="import-body"
        scroll-y
      >
        <view class="import-guide">
          <text
            v-for="(step, index) in instructions"
            :key="step"
            class="import-guide__item"
          >
            {{ index + 1 }}. {{ step }}
          </text>
          <text class="import-guide__note">不支持直接上传 .xls，请在 Excel 中另存为 CSV，或复制网页表格粘贴。</text>
        </view>

        <view class="import-kind-tabs">
          <button
            class="import-kind-tabs__item"
            :class="{ 'is-active': importMode === 'class' }"
            @tap="switchMode('class')"
          >
            课表
          </button>
          <button
            class="import-kind-tabs__item"
            :class="{ 'is-active': importMode === 'exam' }"
            @tap="switchMode('exam')"
          >
            考试安排
          </button>
        </view>

        <view class="import-input-head">
          <text class="import-input-head__title">粘贴表格或选择文件</text>
          <view class="import-input-head__actions">
            <button
              class="import-link"
              @tap="fillSample"
            >
              填入示例
            </button>
            <button
              class="import-link"
              @tap="clearText"
            >
              清空
            </button>
          </view>
        </view>
        <textarea
          v-model="text"
          class="import-textarea"
          name="schedule-import-text"
          maxlength="30000"
          :placeholder="importMode === 'exam' ? '粘贴考试安排，或选择 CSV / ICS 文件\n表头：课程名称、考试日期、开始时间、结束时间、考试地点' : '粘贴表格，或选择 CSV / HTML / ICS 文件\nICS 可由 docs/userscript/xmu-jw-ics.user.js 在教务课表页导出'"
        />
        <!-- #ifdef H5 -->
        <button
          class="import-file-btn"
          @tap="pickFileH5"
        >
          选择 CSV / HTML / ICS 文件
        </button>
        <!-- #endif -->
        <!-- #ifndef H5 -->
        <button
          class="import-file-btn"
          @tap="chooseMessageFile"
        >
          从聊天记录选择 CSV / HTML / ICS 文件
        </button>
        <!-- #endif -->
        <text
          v-if="fileName"
          class="import-file-name"
        >
          已读取：{{ fileName }}
        </text>

        <view class="import-stats">
          <text class="import-stats__main">
            识别 {{ parsed.entries.length }} 条日程<text v-if="parsed.stats.courses"> · {{ parsed.stats.courses }} 门课程</text><text v-if="parsed.stats.activities"> · {{ parsed.stats.activities }} 个活动</text><text v-if="parsed.stats.exams"> · {{ parsed.stats.exams }} 场考试</text>
          </text>
          <text
            v-if="parsed.errors.length"
            class="import-stats__warn"
          >
            异常 {{ parsed.errors.length }} 行
          </text>
        </view>

        <view
          v-if="parsed.errors.length"
          class="import-errors"
        >
          <text
            v-for="error in parsed.errors.slice(0, 5)"
            :key="error.line + error.message"
          >
            第 {{ error.line }} 行：{{ error.message }}
          </text>
          <text v-if="parsed.errors.length > 5">…还有 {{ parsed.errors.length - 5 }} 行异常</text>
        </view>

        <view
          v-if="canImport"
          class="import-mode"
        >
          <button
            class="import-mode__item"
            :class="{ 'is-active': mergeMode === 'merge' }"
            @tap="mergeMode = 'merge'"
          >
            追加去重
          </button>
          <button
            class="import-mode__item"
            :class="{ 'is-active': mergeMode === 'replace' }"
            @tap="mergeMode = 'replace'"
          >
            替换全部{{ importMode === 'exam' ? '考试' : '课程' }}
          </button>
        </view>
        <text
          v-if="canImport"
          class="import-mode-hint"
        >
          {{ mergeMode === 'merge' ? '保留现有条目，只追加不重复的记录。' : importMode === 'exam' ? '删除现有考试后重新导入，课程与活动会保留。' : '删除现有课程后重新导入，考试与自定义活动会保留。' }}
        </text>

        <view
          v-if="preview.length"
          class="import-preview"
        >
          <view
            v-for="entry in preview"
            :key="entry.title + (entry.date || entry.weekday) + (entry.startTime || entry.startPeriod) + entry.locationText"
            class="import-row"
          >
            <text
              class="import-row__kind"
              :class="'is-' + entry.kind"
            >
              {{ kindMeta(entry.kind).label }}
            </text>
            <view class="import-row__main">
              <text class="import-row__title">{{ entry.title }}</text>
              <text class="import-row__meta">{{ previewMeta(entry) }}</text>
            </view>
            <text class="import-row__place">{{ entry.locationText || '未填地点' }}</text>
          </view>
          <text
            v-if="parsed.entries.length > preview.length"
            class="import-more"
          >
            仅预览前 {{ preview.length }} 条，导入时会处理全部 {{ parsed.entries.length }} 条
          </text>
        </view>
      </scroll-view>

      <view class="import-foot">
        <button
          class="import-btn"
          @tap="$emit('close')"
        >
          取消
        </button>
        <button
          class="import-btn is-primary"
          :disabled="!canImport"
          @tap="submit"
        >
          导入 {{ parsed.entries.length || '' }} 条
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { WEEKDAY_SHORT, periodAtOrDefault, periodRangeLabel } from '@/utils/xmuSchedule'
import { kindMeta, weeksToText } from '@/utils/schedule'
import {
  IMPORT_EXAM_INSTRUCTIONS,
  IMPORT_EXAM_SAMPLE,
  IMPORT_INSTRUCTIONS,
  IMPORT_SAMPLE,
  parseScheduleImport
} from '@/utils/scheduleImport'

const props = defineProps({
  settings: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['import', 'close'])

const weekdayShort = WEEKDAY_SHORT
const text = ref('')
const fileName = ref('')
const mergeMode = ref('merge')
const importMode = ref('class')
const instructions = computed(() =>
  importMode.value === 'exam' ? IMPORT_EXAM_INSTRUCTIONS : IMPORT_INSTRUCTIONS
)
const sample = computed(() => (importMode.value === 'exam' ? IMPORT_EXAM_SAMPLE : IMPORT_SAMPLE))
const parsed = computed(() =>
  parseScheduleImport(text.value, { settings: props.settings, mode: importMode.value })
)
const preview = computed(() => parsed.value.entries.slice(0, 6))
const canImport = computed(() => parsed.value.entries.length > 0)

function previewMeta(entry) {
  if (entry.kind === 'class') {
    const start = periodAtOrDefault(entry.startPeriod, props.settings)
    const end = periodAtOrDefault(entry.endPeriod, props.settings) || start
    const time = start && end ? ` ${start.start}-${end.end}` : ''
    return `周${weekdayShort[entry.weekday - 1]} · ${periodRangeLabel(entry.startPeriod, entry.endPeriod)}${time} · ${weeksToText(entry.weeks)}`
  }
  const time = entry.allDay ? '全天' : `${entry.startTime}-${entry.endTime}`
  return `${entry.date} ${time}`
}

function fillSample() {
  text.value = sample.value
  fileName.value = ''
}
function switchMode(mode) {
  if (importMode.value === mode) return
  importMode.value = mode
  text.value = ''
  fileName.value = ''
  mergeMode.value = 'merge'
}
function clearText() {
  text.value = ''
  fileName.value = ''
}
function submit() {
  if (!canImport.value) return
  emit('import', {
    entries: parsed.value.entries,
    mode: mergeMode.value,
    target: importMode.value,
    meta: parsed.value.meta || null
  })
}

// #ifdef H5
function pickFileH5() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.csv,.txt,.html,.json,.ics'
  input.style.display = 'none'
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    if (file) readLocalFile(file)
    input.remove()
  })
  document.body.appendChild(input)
  input.click()
}

function readLocalFile(file) {
  const reader = new FileReader()
  reader.onload = () => {
    let content = ''
    try {
      content = new TextDecoder('utf-8', { fatal: true }).decode(reader.result)
    } catch {
      try {
        content = new TextDecoder('gbk').decode(reader.result)
      } catch {
        content = new TextDecoder().decode(reader.result)
      }
    }
    text.value = content
    fileName.value = file.name
  }
  reader.onerror = () => uni.showToast({ title: '读取文件失败，请重试', icon: 'none' })
  reader.readAsArrayBuffer(file)
}
// #endif

// #ifndef H5
function chooseMessageFile() {
  if (typeof wx === 'undefined' || !wx.chooseMessageFile) {
    uni.showToast({ title: '当前端暂不支持选择文件，请粘贴表格文本', icon: 'none' })
    return
  }
  wx.chooseMessageFile({
    count: 1,
    type: 'file',
    extension: ['csv', 'txt', 'html', 'json', 'ics'],
    success: (result) => {
      const file = result.tempFiles?.[0]
      if (!file) return
      wx.getFileSystemManager().readFile({
        filePath: file.path,
        encoding: 'utf8',
        success: (data) => {
          text.value = String(data.data || '')
          fileName.value = file.name || ''
        },
        fail: () => uni.showToast({ title: '读取失败，请确认文件为 UTF-8 编码', icon: 'none' })
      })
    },
    fail: () => {}
  })
}
// #endif
</script>

<style lang="scss" scoped>
.import-mask {
  position: fixed;
  inset: 0;
  z-index: 220;
  background: rgba(31, 43, 54, 0.42);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.import-sheet {
  width: 100%;
  max-height: 92vh;
  background: $color-bg-page;
  border-radius: 24px 24px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.import-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 12px;
  background: $color-bg-card;
  border-bottom: 1px solid $color-border;
}
.import-head__eyebrow {
  display: block;
  font-size: 10px;
  letter-spacing: 2px;
  color: $brand-color;
  font-weight: 700;
}
.import-head__title {
  display: block;
  margin-top: 2px;
  font-size: 19px;
  font-weight: 750;
}
.import-head__close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: $color-bg-soft;
  color: $color-text-secondary;
  font-size: 22px;
  line-height: 1;
}
.import-body {
  flex: 1;
  min-height: 0;
  padding: 16px 20px 24px;
  box-sizing: border-box;
}
.import-guide {
  padding: 14px;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
}
.import-guide__item {
  display: block;
  font-size: 11px;
  line-height: 1.8;
  color: $color-text-regular;
}
.import-guide__note {
  display: block;
  margin-top: 6px;
  font-size: 10px;
  line-height: 1.7;
  color: $color-warning;
}
.import-kind-tabs {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}
.import-kind-tabs__item {
  flex: 1;
  padding: 9px 0;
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
.import-input-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 16px 0 8px;
}
.import-input-head__title {
  font-size: 13px;
  font-weight: 750;
}
.import-input-head__actions {
  display: flex;
  gap: 10px;
}
.import-link {
  color: $brand-color;
  font-size: 11px;
  font-weight: 700;
}
.import-textarea {
  width: 100%;
  height: 150px;
  min-height: 150px;
  max-height: 150px;
  box-sizing: border-box;
  padding: 12px;
  border: 1px solid $color-border;
  border-radius: 12px;
  background: $color-bg-card;
  font-size: 12px;
  line-height: 1.7;
  color: $color-text-primary;
}
.import-file {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 10px;
  width: 100%;
  box-sizing: border-box;
  padding: 10px 14px;
  border: 1px dashed $color-border;
  border-radius: 10px;
  background: $color-bg-card;
  color: $brand-color;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  input {
    display: none;
  }
}
.import-file-btn {
  margin-top: 10px;
  padding: 9px 14px;
  border: 1px dashed $color-border;
  border-radius: 10px;
  background: $color-bg-card;
  color: $brand-color;
  font-size: 12px;
}
.import-file-name {
  display: block;
  margin-top: 6px;
  font-size: 10px;
  color: $color-text-secondary;
}
.import-stats {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
}
.import-stats__main {
  font-size: 12px;
  font-weight: 700;
  color: $color-text-primary;
}
.import-stats__warn {
  font-size: 11px;
  color: $color-warning;
}
.import-errors {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: $color-warning-bg;
  color: $color-warning;
  font-size: 10px;
  line-height: 1.7;
  text {
    display: block;
  }
}
.import-mode {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}
.import-mode__item {
  flex: 1;
  padding: 9px 0;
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
.import-mode-hint {
  display: block;
  margin-top: 6px;
  font-size: 10px;
  line-height: 1.7;
  color: $color-text-secondary;
}
.import-preview {
  margin-top: 10px;
  border-radius: $radius-base;
  background: $color-bg-card;
  box-shadow: $shadow-card;
  overflow: hidden;
}
.import-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid $color-bg-soft;
  &:last-child {
    border-bottom: 0;
  }
}
.import-row__main {
  flex: 1;
  min-width: 0;
}
.import-row__kind {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 999px;
  background: $brand-color-light;
  color: $brand-deep;
  font-size: 9px;
  font-weight: 700;
  &.is-exam {
    background: $color-error-bg;
    color: $color-error;
  }
  &.is-event {
    background: $color-indigo-bg;
    color: $color-indigo;
  }
}
.import-row__title {
  display: block;
  font-size: 12px;
  font-weight: 700;
}
.import-row__meta {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  color: $color-text-secondary;
}
.import-row__place {
  flex-shrink: 0;
  max-width: 40%;
  font-size: 10px;
  color: $color-text-regular;
  text-align: right;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.import-more {
  display: block;
  padding: 8px 12px;
  font-size: 10px;
  color: $color-text-secondary;
  background: $color-bg-soft;
}
.import-foot {
  display: flex;
  gap: 10px;
  padding: 12px 20px calc(14px + env(safe-area-inset-bottom));
  background: $color-bg-card;
  border-top: 1px solid $color-border;
}
.import-btn {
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
  &[disabled] {
    opacity: 0.5;
  }
}
@media (min-width: 900px) {
  .import-mask {
    align-items: center;
  }
  .import-sheet {
    width: 620px;
    max-height: 86vh;
    border-radius: 20px;
  }
}
</style>
