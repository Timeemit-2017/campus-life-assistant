import { ref } from 'vue'
import { readScreenshotText } from '@/utils/localOcr'
import { decodeTextFile } from '@/utils/decodeTextFile'

export function useScheduleFile(text) {
  const fileName = ref('')
  const busy = ref(false)

  async function read(name, task) {
    if (busy.value) return
    busy.value = true
    try {
      const content = await task()
      if (!content.trim()) throw new Error('没有识别到文字')
      text.value = content
      fileName.value = name
    } catch (error) {
      if (error.code !== 'CANCELLED') {
        uni.showToast({ title: error.message || '读取失败，请重试', icon: 'none' })
      }
    } finally {
      busy.value = false
    }
  }

  function screenshot() {
    return read('截图识别', readScreenshotText)
  }

  // #ifdef H5
  function pickFileH5() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.xls,.xlsx,.csv,.txt,.html,.json,.ics'
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return
      read(file.name, async () => {
        if (file.size > 5242880) throw new Error('文件不能超过 5 MB')
        const bytes = await file.arrayBuffer()
        if (!/\.xlsx?$/i.test(file.name)) return decodeTextFile(bytes)
        const { readWorkbook } = await import('@/utils/workbook.js')
        return readWorkbook(bytes)
      })
    }
    input.click()
  }
  // #endif

  // #ifndef H5
  function chooseMessageFile() {
    if (typeof wx === 'undefined' || !wx.chooseMessageFile) {
      uni.showToast({ title: '当前端请粘贴表格文本', icon: 'none' })
      return
    }
    wx.chooseMessageFile({
      count: 1, type: 'file', extension: ['csv', 'txt', 'html', 'json', 'ics'],
      success: ({ tempFiles }) => {
        const file = tempFiles?.[0]
        if (!file) return
        read(file.name, async () => {
          const fs = wx.getFileSystemManager()
          try {
            if (file.size > 5242880) throw new Error('文件不能超过 5 MB')
            const bytes = await new Promise((resolve, reject) => fs.readFile({
              filePath: file.path, success: result => resolve(result.data), fail: reject
            }))
            return decodeTextFile(bytes)
          } finally {
            fs.unlink({ filePath: file.path, fail: () => {
              uni.showToast({ title: '临时文件未能清理', icon: 'none' })
            } })
          }
        })
      }
    })
  }
  // #endif
  return {
    busy, fileName, screenshot,
    // #ifdef H5
    pickFileH5,
    // #endif
    // #ifndef H5
    chooseMessageFile,
    // #endif
  }
}
