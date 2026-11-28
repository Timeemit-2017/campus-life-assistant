<template>
  <view
    :id="previewId"
    class="resume-document"
    role="region"
    aria-label="简历排版预览"
  >
    <view
      v-for="page in pages"
      :key="page.number"
      class="resume-document__sheet-group"
    >
      <view
        class="resume-document__sheet"
        :style="{ height: pageHeight + 'px' }"
      >
        <template
          v-for="(item, index) in page.items"
          :key="index"
        >
          <view
            v-if="item.kind === 'rule'"
            class="resume-document__rule"
            :style="itemStyle(item)"
          />
          <image
            v-else-if="item.kind === 'image'"
            class="resume-document__photo"
            :src="item.source"
            mode="aspectFill"
            :style="itemStyle(item)"
          />
          <text
            v-else
            class="resume-document__line"
            :selectable="true"
            :style="itemStyle(item)"
          >
            {{ item.text }}
          </text>
        </template>
        <view
          v-if="!page.items.length"
          class="resume-document__empty"
        >
          填写内容，生成你的简历
        </view>
      </view>
      <text class="resume-document__page-number">{{ page.number }} / {{ pages.length }}</text>
    </view>
    <!-- #ifdef MP-WEIXIN -->
    <canvas
      :canvas-id="canvasId"
      :id="canvasId"
      class="resume-export-canvas"
      :style="{ width: RESUME_PAGE.width + 'px', height: RESUME_PAGE.height + 'px' }"
    />
    <!-- #endif -->
  </view>
</template>

<script setup>
import { computed, getCurrentInstance, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RESUME_PAGE, buildResumePages, openResumePrint } from '@/utils/resumeDocument.js'
// #ifdef MP-WEIXIN
import { exportMiniProgramPdf } from '@/utils/resumeWechat.js'
// #endif

const props = defineProps({
  profile: { type: Object, required: true },
  templateId: { type: String, default: 'blue' }
})
const emit = defineEmits(['page-count'])
const instance = getCurrentInstance()
const previewId = `resume-preview-${instance.uid}`
const canvasId = `resume-canvas-${instance.uid}`
const previewWidth = ref(300)
const scale = computed(() => previewWidth.value / RESUME_PAGE.width)
const pageHeight = computed(() => RESUME_PAGE.height * scale.value)
let measureText
// #ifdef H5
const metricsCanvas = document.createElement('canvas')
const metricsContext = metricsCanvas.getContext('2d')
if (metricsContext)
  measureText = (value, size, weight, font) => {
    metricsContext.font = `${weight} ${size}px ${font}`
    return metricsContext.measureText(value).width
  }
// #endif
const pages = computed(() => buildResumePages(props.profile, props.templateId, { measureText }))
const pageCount = computed(() => pages.value.length)
watch(pageCount, (count) => emit('page-count', count), { immediate: true })

function itemStyle(item) {
  const result = {
    left: `${(item.x / RESUME_PAGE.width) * 100}%`,
    top: `${item.y * scale.value}px`,
    width: `${(item.width / RESUME_PAGE.width) * 100}%`,
    height: `${item.height * scale.value}px`
  }
  if (item.kind === 'rule') result.backgroundColor = item.color
  if (item.kind === 'text')
    Object.assign(result, {
      fontSize: `${item.size * scale.value}px`,
      fontWeight: item.weight,
      fontFamily: item.font,
      color: item.color,
      textAlign: item.align,
      paddingTop: `${(item.textOffset || 0) * scale.value}px`
    })
  return result
}

function measurePreview() {
  nextTick(() =>
    uni
      .createSelectorQuery()
      .in(instance.proxy)
      .select(`#${previewId}`)
      .boundingClientRect((rect) => {
        if (rect?.width > 0) previewWidth.value = Math.min(RESUME_PAGE.width, rect.width)
      })
      .exec()
  )
}
let resizeObserver
onMounted(() => {
  measurePreview()
  uni.onWindowResize(measurePreview)
  // #ifdef H5
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measurePreview)
    const element = document.getElementById(previewId)
    if (element) resizeObserver.observe(element)
  }
  // #endif
})
onUnmounted(() => {
  uni.offWindowResize(measurePreview)
  resizeObserver?.disconnect()
})

async function exportPdf() {
  // #ifdef H5
  return openResumePrint(pages.value, props.profile.fullName)
  // #endif
  // #ifdef MP-WEIXIN
  return exportMiniProgramPdf(pages.value, canvasId, instance.proxy)
  // #endif
  // #ifndef H5
  // #ifndef MP-WEIXIN
  throw new Error('请使用网页版或微信小程序导出简历')
  // #endif
  // #endif
}

defineExpose({ exportPdf, pageCount, refreshLayout: measurePreview })
</script>

<style scoped>
.resume-document {
  width: 100%;
  max-width: 794px;
  margin: 0 auto;
}
.resume-document__sheet {
  position: relative;
  width: 100%;
  background: #fff;
  box-shadow: 0 6px 22px rgba(35, 56, 63, 0.08);
}
.resume-document__line,
.resume-document__rule,
.resume-document__photo {
  position: absolute;
  box-sizing: border-box;
}
.resume-document__line {
  display: block;
  white-space: pre;
  line-height: 1.5;
}
.resume-document__photo {
  border-radius: 50%;
}
.resume-document__page-number {
  display: block;
  padding: 14px 0 20px;
  color: #6e8088;
  font-size: 12px;
  text-align: center;
}
.resume-document__empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  color: #8d9a9f;
  font-size: 14px;
  text-align: center;
}
.resume-export-canvas {
  position: fixed;
  left: -10000px;
  top: 0;
  pointer-events: none;
}
</style>
