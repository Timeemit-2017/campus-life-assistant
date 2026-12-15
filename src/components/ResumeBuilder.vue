<template>
  <view class="builder">
    <view
      id="resume-builder"
      class="builder-toolbar"
    >
      <view>
        <text class="builder-title">简历模板与预览</text>
        <text class="builder-caption">选择排版样式并填写经历，实时预览 A4 效果。</text>
      </view>
      <button
        class="text-button"
        @tap="$emit('sample')"
      >
        试填示例
      </button>
    </view>

    <view
      class="template-list"
      aria-label="选择简历模板"
    >
      <button
        v-for="item in templates"
        :key="item.id"
        class="template-choice"
        :class="[{ 'is-selected': profile.templateId === item.id }, 'choice-' + item.id]"
        :aria-pressed="profile.templateId === item.id"
        @tap="updateField('templateId', item.id)"
      >
        <view
          class="template-mini"
          aria-hidden="true"
        >
          <view
            v-if="item.id === 'centered'"
            class="mini-photo"
          />
          <view class="mini-name" />
          <view class="mini-contact" />
          <view
            v-for="line in 3"
            :key="line"
            class="mini-section"
          >
            <view class="mini-rule" />
            <view class="mini-line" />
            <view class="mini-line is-short" />
          </view>
        </view>
        <view class="template-info">
          <text class="template-name">{{ item.name }}</text>
          <text class="template-desc">{{ item.desc }}</text>
        </view>
        <text class="template-check">{{ profile.templateId === item.id ? '✓ 已选' : '选择' }}</text>
      </button>
    </view>

    <view class="mobile-views">
      <button
        :class="{ 'is-active': mobileView === 'edit' }"
        @tap="mobileView = 'edit'"
      >
        填写内容
      </button>
      <button
        :class="{ 'is-active': mobileView === 'preview' }"
        @tap="mobileView = 'preview'"
      >
        查看预览
      </button>
    </view>

    <view class="builder-workspace">
      <view
        class="editor-pane"
        :class="{ 'mobile-hidden': mobileView !== 'edit' }"
      >
        <view class="editor-heading">
          <text>简历内容</text>
          <view class="save-message">
            <text :class="{ 'is-error': saveState === 'failed' }">{{ saveLabel }}</text>
            <button
              v-if="saveState === 'failed'"
              class="text-button"
              @tap="$emit('retry')"
            >
              重试
            </button>
          </view>
        </view>
        <view class="editor-section">
          <text class="section-label">01 / 基本信息</text>
          <view class="field-grid">
            <view
              v-for="field in basicFields"
              :key="field.key"
              class="field"
              :class="{ 'full-width': field.wide }"
            >
              <text class="field-label">{{ field.label }}</text>
              <input
                :value="profile[field.key]"
                :maxlength="field.max"
                :aria-label="field.label"
                :placeholder="field.placeholder"
                class="builder-input"
                @input="updateField(field.key, $event.detail.value)"
              />
            </view>
          </view>
          <view
            v-if="profile.templateId === 'centered'"
            class="photo-row"
          >
            <image
              v-if="profile.photo"
              class="photo-preview"
              :src="profile.photo"
              mode="aspectFill"
            />
            <view class="photo-actions">
              <button
                class="secondary-button"
                :disabled="photoBusy"
                @tap="choosePhoto"
              >
                {{ photoBusy ? '处理中…' : profile.photo ? '更换照片' : '添加照片（可选）' }}
              </button>
              <button
                v-if="profile.photo"
                class="text-button"
                @tap="updateField('photo', '')"
              >
                移除照片
              </button>
            </view>
          </view>
          <text
            v-if="profile.templateId === 'centered'"
            class="field-hint"
          >
            JPG / PNG，500 KB 以内。照片只用于这套模板。
          </text>
        </view>
        <view
          v-for="section in contentFields"
          :key="section.key"
          class="editor-section"
        >
          <view class="section-heading">
            <text class="section-label">{{ section.heading }}</text>
            <text class="field-optional">{{ section.optional ? '选填' : '' }}</text>
          </view>
          <textarea
            :value="profile[section.key]"
            :maxlength="section.max"
            :aria-label="section.label"
            :placeholder="section.placeholder"
            class="builder-textarea"
            :class="{ 'is-tall': section.key === 'experience' }"
            @input="updateField(section.key, $event.detail.value)"
          />
          <text class="field-hint">{{ section.hint }}</text>
        </view>
        <button
          class="diagnosis-link"
          @tap="$emit('diagnose')"
        >
          检查内容结构与岗位关键词
          <text>→</text>
        </button>
      </view>

      <view
        class="preview-pane"
        :class="{ 'mobile-hidden': mobileView !== 'preview' }"
      >
        <view class="preview-heading">
          <view>
            <text class="preview-title">{{ selectedTemplate.name }}</text>
            <text class="preview-caption">A4 · 实时预览</text>
          </view>
          <text class="preview-badge">A4 排版</text>
        </view>
        <view class="export-panel">
          <button
            class="export-button"
            :disabled="exportBusy"
            @tap="exportResume"
          >
            {{ exportBusy ? '正在生成…' : exportLabel }}
          </button>
          <text class="export-hint">{{ exportHint }}</text>
          <text
            v-if="exportMessage"
            class="export-message"
            :class="{ 'is-error': exportFailed }"
            role="status"
          >
            {{ exportMessage }}
          </text>
        </view>
        <view class="document-stage">
          <ResumeDocument
            ref="resumeDocument"
            :profile="profile"
            :template-id="profile.templateId"
          />
        </view>
      </view>
    </view>
    <button
      v-if="mobileView === 'edit'"
      class="mobile-preview-button"
      @tap="showMobilePreview"
    >
      预览我的简历 →
    </button>
  </view>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import ResumeDocument from './ResumeDocument.vue'
import { basicFields, contentFields } from './resume/resumeFields'
import { RESUME_TEMPLATES as templates } from '@/utils/resumeDocument'
import { readResumePhoto } from '@/utils/resumePhoto'
import { scrollToResumeSection } from '@/utils/navigation'

const props = defineProps({
  profile: { type: Object, required: true },
  saveState: String,
  saveLabel: String
})
const emit = defineEmits(['change', 'sample', 'retry', 'diagnose'])
const resumeDocument = ref(null)
const mobileView = ref('edit')
const exportBusy = ref(false)
const exportMessage = ref('')
const exportFailed = ref(false)
const photoBusy = ref(false)
const selectedTemplate = computed(
  () => templates.find((item) => item.id === props.profile.templateId) || templates[0]
)
let exportLabel = '导出 PDF'
let exportHint = '生成文件后可保存或分享。'
// #ifdef H5
exportLabel = '打印 / 保存 PDF'
exportHint = '在打印窗口选择“另存为 PDF”，纸张选 A4，关闭页眉和页脚。'
// #endif
// #ifdef MP-WEIXIN
exportHint = '生成图片版 PDF，可保存或转发；文字不可直接选取。'
// #endif

function updateField(key, value) {
  emit('change', { [key]: value })
  exportMessage.value = ''
}
watch(mobileView, async (value) => {
  if (value !== 'preview') return
  await nextTick()
  resumeDocument.value?.refreshLayout()
})
async function showMobilePreview() {
  mobileView.value = 'preview'
  await nextTick()
  scrollToResumeSection('.mobile-views')
}
async function exportResume() {
  if (exportBusy.value) return
  exportFailed.value = false
  exportMessage.value = ''
  if (!props.profile.fullName.trim()) {
    exportFailed.value = true
    exportMessage.value = '请先填写姓名，再导出简历。'
    return
  }
  if (
    !['education', 'summary', 'experience', 'campusExperience', 'awards'].some((key) =>
      props.profile[key].trim()
    )
  ) {
    exportFailed.value = true
    exportMessage.value = '请至少填写一项教育、技能或经历内容。'
    return
  }
  exportBusy.value = true
  try {
    const result = await resumeDocument.value.exportPdf()
    exportMessage.value =
      result.status === 'print-dialog-opened'
        ? '打印窗口已打开，请在窗口中保存 PDF。'
        : 'PDF 已打开，可通过右上角菜单保存或转发。'
  } catch (error) {
    exportFailed.value = true
    exportMessage.value = error?.message || '导出未完成，请重试。'
  } finally {
    exportBusy.value = false
  }
}
function choosePhoto() {
  if (photoBusy.value) return
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album'],
    success: async (result) => {
      photoBusy.value = true
      try {
        const dataUrl = await readResumePhoto(result)
        updateField('photo', dataUrl)
      } catch (error) {
        uni.showToast({ title: error?.message || '照片读取失败，请重试', icon: 'none' })
      } finally {
        photoBusy.value = false
      }
    },
    fail: (error) => {
      if (!/cancel/.test(error.errMsg || ''))
        uni.showToast({ title: '无法打开相册，请重试', icon: 'none' })
    }
  })
}
</script>

<style lang="scss" scoped src="./ResumeBuilder.scss"></style>
