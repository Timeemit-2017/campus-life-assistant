<template>
  <view class="data-panel">
    <text>本机数据</text>
    <view class="actions">
      <button class="data-action" @tap="download('json')">导出 JSON</button>
      <button class="data-action" @tap="download('csv')">导出 CSV</button>
      <button class="data-action danger" @tap="confirmDelete">删除数据</button>
    </view>
    <text v-if="message">{{ message }}</text>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { clearLocalData, exportLocalData } from '@/utils/localData'

const message = ref('')
function download(format) {
  try {
    const content = exportLocalData(format)
    const name = 'campus-' + Date.now() + '.' + format
    // #ifdef H5
    const url = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }))
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    // #endif
    // #ifdef MP-WEIXIN
    const filePath = wx.env.USER_DATA_PATH + '/' + name
    const fs = wx.getFileSystemManager()
    fs.writeFileSync(filePath, content, 'utf8')
    wx.shareFileMessage({
      filePath, fileName: name,
      fail: () => { message.value = '未能分享文件' },
      complete: () => fs.unlink({ filePath })
    })
    // #endif
    // #ifdef APP-PLUS
    uni.setClipboardData({ data: content, fail: () => { message.value = '导出失败' } })
    // #endif
  } catch {
    message.value = '导出失败，请检查存储空间'
  }
}

function confirmDelete() {
  uni.showModal({
    title: '删除本机账户和全部数据？',
    content: '包括账单、预算、日程、收藏和简历。操作不可撤销，已导出的文件和云端备份不受影响。',
    confirmText: '永久删除',
    confirmColor: '#b42318',
    success: ({ confirm }) => {
      if (!confirm) return
      if (clearLocalData().length) {
        message.value = '部分数据未能删除，请重试'
        return
      }
      // #ifdef H5
      window.location.reload()
      // #endif
      // #ifndef H5
      uni.reLaunch({ url: '/pages/map/index' })
      // #endif
    }
  })
}
</script>

<style lang="scss" scoped>
.data-panel { margin: 16px 0; font-size: 14px; }
.actions { display: flex; gap: 8px; margin-top: 10px; }
.data-action { flex: 1; font-size: 13px; padding: 8px 0; background: $color-bg-soft; color: $brand-deep; }
.danger { color: $color-error; }
</style>
