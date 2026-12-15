import { ref } from 'vue'
import { readScreenshotText } from '../utils/localOcr.js'
import { parseBillScreenshot } from '../utils/billScreenshot.js'
import { loadMerchantRules } from '../utils/ledger.js'
import { decodeBillBytes, parseBillCsv } from '../utils/billImport.js'
import { XMU_PLACES } from '../utils/xmuMapData.js'

const MAX_FILE_BYTES = 20 * 1024 * 1024

export const encodings = [
  { key: 'auto', label: '自动识别编码' },
  { key: 'utf-8', label: 'UTF-8' },
  { key: 'gbk', label: 'GBK' }
]

export function useBillSource(onParsed) {
  const source = ref('wechat')
  const encodingIndex = ref(0)
  const busy = ref(false)
  const errorMessage = ref('')
  const showPaste = ref(false)
  const pasted = ref('')
  const ocrText = ref('')

  function selectSource(key) {
    source.value = key
    errorMessage.value = ''
  }

  function parseText(text, name) {
    errorMessage.value = ''
    try {
      const parse = source.value === 'ocr' ? parseBillScreenshot : parseBillCsv
      const data = parse(text, {
        source: source.value,
        places: XMU_PLACES,
        merchantRules: loadMerchantRules()
      })
      onParsed({ data, name })
      pasted.value = ''
      ocrText.value = ''
    } catch (error) {
      errorMessage.value = error.message || '解析失败，请检查账单后重试'
    }
  }

  async function recognize() {
    busy.value = true
    errorMessage.value = ''
    try {
      ocrText.value = await readScreenshotText()
      parseText(ocrText.value, '账单截图')
    } catch (error) {
      if (error.code !== 'CANCELLED') errorMessage.value = error.message
    } finally {
      busy.value = false
    }
  }

  async function readCsv(file, readBytes) {
    if (file.size > MAX_FILE_BYTES) {
      errorMessage.value = '文件超过 20 MB，请按月导出后分别导入'
      return
    }
    busy.value = true
    try {
      const bytes = await readBytes()
      const encoding = encodings[encodingIndex.value].key
      parseText(decodeBillBytes(bytes, encoding), file.name)
    } catch {
      errorMessage.value = '读取失败，请切换编码重试，或粘贴 CSV 文本。'
    } finally {
      busy.value = false
    }
  }

  function chooseFile() {
    errorMessage.value = ''
    // #ifdef H5
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.csv,text/csv'
    input.onchange = () => {
      const file = input.files?.[0]
      if (file) readCsv(file, () => file.arrayBuffer())
    }
    input.click()
    // #endif

    // #ifdef MP-WEIXIN
    uni.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['csv'],
      async success({ tempFiles }) {
        const file = tempFiles[0]
        if (!file) return
        const fs = uni.getFileSystemManager()
        try {
          await readCsv(file, () => fs.readFileSync(file.path))
        } finally {
          fs.unlink({ filePath: file.path, fail() {} })
        }
      },
      fail(error) {
        if (!String(error.errMsg).includes('cancel')) errorMessage.value = '文件选择失败，请重试'
      }
    })
    // #endif

    // #ifndef H5
    // #ifndef MP-WEIXIN
    showPaste.value = true
    errorMessage.value = '当前端请粘贴 CSV 文本导入；也可使用 H5 或微信小程序选择文件。'
    // #endif
    // #endif
  }

  return {
    source, selectSource, encodingIndex, busy, errorMessage,
    showPaste, pasted, ocrText, chooseFile, recognize, parseText
  }
}
