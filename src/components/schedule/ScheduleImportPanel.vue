<template>
  <view class="import-mask">
    <view
      class="import-mask__backdrop"
      @tap="$emit('close')"
    />
    <view class="import-sheet" @tap.stop>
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
        :show-scrollbar="false"
      >
        <view v-if="importMode === 'class'" class="import-kind-tabs import-method">
          <button class="import-kind-tabs__item" :class="{ 'is-active': mobile }" @tap="mobile = true">手机书签</button>
          <button class="import-kind-tabs__item" :class="{ 'is-active': !mobile }" @tap="mobile = false">电脑脚本</button>
        </view>
        <view v-if="mobile && importMode === 'class'" class="import-guide">
          <text class="import-guide__title">小夏获取课表 · 无需安装扩展</text>
          <text class="import-guide__item">1. 首次使用，复制下方代码。在手机浏览器收藏任意网页，编辑书签，名称改为「小夏获取课表」，网址全部替换为代码并保存。</text>
          <text class="import-guide__item">2. 在同一浏览器登录 jw.xmu.edu.cn，打开「我的课表」。从书签中运行「小夏获取课表」，按提示选择学期。</text>
          <text class="import-guide__item">3. 复制成功后返回这里，粘贴并核对课表。</text>
          <view class="bookmark-actions">
            <button class="import-kind-tabs__item" @tap="copyBookmark">复制书签代码</button>
            <button class="import-kind-tabs__item is-active" :disabled="busy" @tap="pasteBookmark">粘贴课表并预览</button>
          </view>
          <text class="import-guide__note">只在厦大教务运行。若点击无反应，可在地址栏输入书签名，点选书签建议。浏览器不支持时可改用文件导入。</text>
        </view>
        <view v-else class="import-guide">
          <text class="import-guide__title">厦大教务 · 浏览器脚本导入</text>
          <!-- #ifdef H5 -->
          <view class="import-guide__links">
            <a href="/xmu-jw-ics.user.js" target="_blank" rel="noopener noreferrer">安装导出脚本</a>
            <a href="https://jw.xmu.edu.cn/" target="_blank" rel="noopener noreferrer">打开厦大教务 ↗</a>
          </view>
          <!-- #endif -->
          <text
            v-for="(step, index) in instructions"
            :key="step"
            class="import-guide__item"
          >
            {{ index + 1 }}. {{ step }}
          </text>
          <text class="import-guide__note">只在学校网站登录。也可直接粘贴表格，修改原文会重置核对结果。</text>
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
          v-if="!isCalendarFile && !hasBookmark"
          v-model="text"
          class="import-textarea"
          name="schedule-import-text"
          maxlength="30000"
          :placeholder="importMode === 'exam' ? '粘贴考试安排，或选择 CSV / ICS 文件\n表头：课程名称、考试日期、开始时间、结束时间、考试地点' : '粘贴课程表，或在下方选择脚本导出的 ICS 文件\n表头：课程名称、星期、节次、周次、地点、教师'"
        />
        <!-- #ifdef H5 -->
        <button
          class="import-file-btn"
          @tap="pickFileH5"
        >
          选择 Excel / CSV / HTML / ICS 文件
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
        <button :class="{ 'is-disabled': busy }" class="import-file-btn" :disabled="busy" @tap="screenshot">
          {{ busy ? '正在读取…' : '选择截图识别' }}
        </button>
        <text
          v-if="fileName"
          class="import-file-name"
        >
          已读取：{{ fileName }}
        </text>

        <text v-if="hasBookmark && !parsed.meta?.termStart" class="import-guide__item">
          {{ parsed.meta.semester }} 学期 · 请在课表设置中核对开学日期
        </text>
        <text v-if="parsed.meta?.termStart" class="import-guide__item">
          {{ parsed.meta.semester }} 学期 · 第一周周一 {{ parsed.meta.termStart }}
        </text>
        <view class="import-stats">
          <text class="import-stats__main">
            待确认 {{ rows.length }} 条 · 重复 {{ previewMerge.duplicates }} 条
          </text>
          <text
            v-if="text && parsed.errors.length"
            class="import-stats__warn"
          >
            异常 {{ parsed.errors.length }} 行
          </text>
        </view>

        <view
          v-if="text && parsed.errors.length"
          class="import-errors"
        >
          <text
            class="import-error-line"
            v-for="error in parsed.errors.slice(0, 5)"
            :key="error.line + error.message"
          >
            第 {{ error.line }} 行：{{ error.message }}
          </text>
          <text class="import-error-line" v-if="parsed.errors.length > 5">…还有 {{ parsed.errors.length - 5 }} 行异常</text>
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

        <view v-if="conflicts.length" class="import-errors">
          <text class="import-error-line" v-for="pair in conflicts" :key="pair.aId + pair.bId">
            时间冲突：{{ pair.aTitle }} / {{ pair.bTitle }} · {{ pair.periodText }}
          </text>
        </view>
        <view
          v-if="preview.length"
          class="import-preview"
        >
          <view
            v-for="entry in preview"
            :key="entry.id"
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
              <text class="import-row__meta">{{ previewMeta(entry) }} · {{ entry.locationText || '未填地点' }}</text>
            </view>
            <button class="import-link" @tap="editing = entry">修改</button>
            <button class="import-link" @tap="discard(entry)">移除</button>
          </view>
          <button v-if="rows.length > preview.length" class="import-link" @tap="limit += 30">
            显示更多（{{ preview.length }}/{{ rows.length }}）
          </button>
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
          :class="{ 'is-disabled': !canImport }"
          class="import-btn is-primary"
          :disabled="!canImport"
          @tap="submit"
        >
          导入 {{ rows.length || '' }} 条
        </button>
      </view>
    </view>
    <ScheduleEditor
      v-if="editing" mode="preview" :entry="editing" :settings="settings" :entries="combined"
      @close="editing = null" @save="revise"
    />
  </view>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import ScheduleEditor from './ScheduleEditor.vue'
import { isBookmark } from '@/utils/xmuBookmarkImport'
import { useScheduleFile } from '@/composables/useScheduleFile'
import { WEEKDAY_SHORT, periodAtOrDefault, periodRangeLabel } from '@/utils/xmuSchedule'
import { findConflicts, makeId, kindMeta, weeksToText } from '@/utils/schedule'
import {
  IMPORT_EXAM_INSTRUCTIONS,
  IMPORT_EXAM_SAMPLE,
  IMPORT_INSTRUCTIONS,
  IMPORT_SAMPLE,
  mergeImportedEntries,
  parseScheduleImport
} from '@/utils/scheduleImport'

const props = defineProps({
  entries: { type: Array, required: true },
  settings: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['import', 'close'])

const weekdayShort = WEEKDAY_SHORT
const text = ref('')
// #ifdef H5
onMounted(() => document.documentElement.classList.add('schedule-modal-open'))
onUnmounted(() => document.documentElement.classList.remove('schedule-modal-open'))
// #endif
const {
  busy, fileName, screenshot,
  // #ifdef H5
  pickFileH5,
  // #endif
  // #ifndef H5
  chooseMessageFile,
  // #endif
} = useScheduleFile(text)
const isCalendarFile = computed(() => /\.ics$/i.test(fileName.value) && /BEGIN:VCALENDAR/i.test(text.value))
const mergeMode = ref('merge')
const importMode = ref('class')
const mobile = ref(true)
const hasBookmark = computed(() => isBookmark(text.value.trim()) && !!parsed.value.meta)

function notify(title) {
  uni.showToast({ title, icon: 'none' })
}
function copyBookmark() {
  uni.setClipboardData({
    data: __XMU_BOOKMARK__,
    showToast: false,
    success: () => notify('已复制，请编辑浏览器书签'),
    fail: () => notify('请允许写入剪贴板后重试')
  })
}
function pasteBookmark() {
  uni.getClipboardData({
    success: ({ data }) => {
      if (importMode.value !== 'class' || busy.value) return
      const value = String(data || '').trim()
      if (!isBookmark(value)) {
        return notify(value.startsWith('javascript:') ? '请先在教务页面运行书签' : '未找到书签课表，请重新复制')
      }
      const result = parseScheduleImport(value)
      if (!result.entries.length) return notify(result.errors[0]?.message || '没有可导入的课程')
      mergeMode.value = 'merge'
      fileName.value = ''
      text.value = value
      notify('已识别 ' + result.entries.length + ' 条，请下滑核对')
    },
    fail: () => notify('请允许粘贴，或长按输入框粘贴')
  })
}
const instructions = computed(() =>
  importMode.value === 'exam' ? IMPORT_EXAM_INSTRUCTIONS : IMPORT_INSTRUCTIONS
)
const sample = computed(() => (importMode.value === 'exam' ? IMPORT_EXAM_SAMPLE : IMPORT_SAMPLE))
const parsed = computed(() =>
  parseScheduleImport(text.value, { settings: props.settings, mode: importMode.value })
)
const rows = ref([])
const editing = ref(null)
const limit = ref(30)
watch(parsed, result => {
  rows.value = result.entries.map(entry => ({ ...entry, id: makeId(entry.kind) }))
  limit.value = 30
})
const preview = computed(() => rows.value.slice(0, limit.value))
const previewMerge = computed(() => mergeImportedEntries(
  props.entries, rows.value, mergeMode.value, importMode.value
))
const combined = computed(() => previewMerge.value.entries)
const conflicts = computed(() => {
  const ids = new Set(rows.value.map(entry => entry.id))
  return findConflicts(combined.value).filter(pair => ids.has(pair.aId) || ids.has(pair.bId))
})
const canImport = computed(() => !busy.value && rows.value.length > 0)

function revise(entry) {
  rows.value = rows.value.map(row => row.id === entry.id ? entry : row)
  editing.value = null
}
function discard(entry) {
  rows.value = rows.value.filter(row => row.id !== entry.id)
}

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
  const accept = () => emit('import', {
    entries: rows.value, mode: mergeMode.value, target: importMode.value, meta: parsed.value.meta
  })
  const replace = mergeMode.value === 'replace'
  if (!replace && !conflicts.value.length) return accept()
  const target = importMode.value === 'exam' ? '考试' : '课程'
  uni.showModal({
    title: replace ? '替换现有' + target : '日程冲突',
    content: (replace ? '将删除现有全部' + target + '。' : '') +
      '待导入 ' + rows.value.length + ' 条，冲突 ' + conflicts.value.length + ' 处，继续吗？',
    success: result => { if (result.confirm) accept() }
  })
}
</script>

<style lang="scss" scoped src="./ScheduleImportPanel.scss"></style>
