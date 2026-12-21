<template>
  <view class="report">
    <button class="bill-btn make-report" :disabled="busy" @tap="render">
      {{ busy ? '正在绘制…' : '生成月度报告' }}
    </button>
    <canvas class="report-canvas" canvas-id="monthlyReport" id="monthlyReport" />
    <template v-if="url">
      <image class="poster" mode="widthFix" :src="url" @tap="preview" />
      <view class="report-actions">
        <!-- #ifdef H5 -->
        <button class="bill-btn" v-if="shareable" @tap="share">分享长图</button>
        <button class="bill-btn" @tap="download">下载长图</button>
        <!-- #endif -->
        <!-- #ifndef H5 -->
        <button class="bill-btn" @tap="preview">预览与分享长图</button>
        <!-- #endif -->
        <button class="bill-btn" @tap="url = ''">收起</button>
      </view>
    </template>
  </view>
</template>

<script setup>
import { getCurrentInstance, ref, watch } from 'vue'
import { drawMonthlyReport } from '@/utils/billReport'

const props = defineProps({
  month: { type: String, required: true },
  summary: { type: Object, required: true },
  comparison: { type: Object, required: true },
  locations: { type: Object, required: true }
})

const instance = getCurrentInstance().proxy
const busy = ref(false)
const url = ref('')
const shareable = ref(false)
let imageFile
const toast = title => uni.showToast({ title, icon: 'none' })
watch(() => props.summary, () => { url.value = '' })

async function render() {
  if (busy.value) return
  const source = props.summary
  busy.value = true
  const canvas = uni.createCanvasContext('monthlyReport', instance)
  const locations = { ...props.locations }
  // #ifdef H5
  locations.maps = await Promise.all(locations.maps.map(async map => {
    const image = new Image()
    image.src = map.image
    try {
      await image.decode()
      const base = document.createElement('canvas')
      base.width = base.height = 280
      base.getContext('2d').drawImage(image, 0, 0, 280, 280)
      return { ...map, base: base.toDataURL('image/png') }
    } catch { return map }
  }))
  // #endif
  drawMonthlyReport(canvas, { ...props, locations })
  canvas.draw(false, () => {
    uni.canvasToTempFilePath({
      canvasId: 'monthlyReport',
      destWidth: 720,
      destHeight: 1080,
      fileType: 'png',
      async success({ tempFilePath }) {
        if (source !== props.summary) return
        url.value = tempFilePath
        // #ifdef H5
        shareable.value = false
        if (navigator.canShare) {
          const blob = await fetch(tempFilePath).then(res => res.blob())
          imageFile = new File([blob], props.month + '-消费月报.png', { type: blob.type })
          shareable.value = navigator.canShare({ files: [imageFile] })
        }
        // #endif
      },
      fail: () => toast('生成失败，请稍后重试'),
      complete: () => { busy.value = false }
    }, instance)
  })
}

function preview() {
  uni.previewImage({ urls: [url.value] })
}

// #ifdef H5
function download() {
  const link = document.createElement('a')
  link.href = url.value
  link.download = props.month + '-消费月报.png'
  link.click()
}
async function share() {
  try { await navigator.share({ files: [imageFile] }) }
  catch (error) { if (error.name !== 'AbortError') toast('分享失败，可先下载长图') }
}
// #endif
</script>

<style lang="scss" scoped>
.report { margin-top: 16px; }
.report-canvas { position: fixed; left: -1000px; top: 0; width: 360px; height: 540px; pointer-events: none; }
.poster { display: block; width: 100%; max-width: 360px; margin: 12px auto; border-radius: 8px; }
.report-actions { display: flex; gap: 10px; }
.bill-btn {
  margin: 0; flex: 1; font-size: 14px; line-height: 2.8; background: $brand-color-light; color: $brand-color;
  &::after { border: 0; }
}
</style>
