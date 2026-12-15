import { computed, ref, shallowRef } from 'vue'
import { partitionBillImport } from '../utils/billImport.js'
import { getBillCategories, loadLedgerRecords } from '../utils/ledger.js'

const PAGE_SIZE = 12
const ERROR_PAGE_SIZE = 20

function pageSlice(list, page, size) {
  return list.slice(page * size, (page + 1) * size)
}

export function useBillImportReview(commit) {
  const parsed = ref(null)
  const existing = shallowRef([])
  const fileName = ref('')
  const result = shallowRef(null)
  const editing = ref(null)
  const page = ref(0)
  const errorPage = ref(0)
  const showErrors = ref(false)
  const batchCategories = ['请选择支出分类', ...getBillCategories('expense')]

  const partition = computed(() => partitionBillImport(parsed.value?.rows || [], existing.value))
  const candidates = computed(() => partition.value.fresh)
  const selected = computed(() => candidates.value.filter(row => !row.excluded))
  const stats = computed(() => {
    const recognized = parsed.value?.rows.length || 0
    const duplicates = partition.value.duplicates.length
    return {
      recognized,
      duplicates,
      rate: recognized ? Math.round(duplicates / recognized * 100) : 0,
      errors: parsed.value?.errors.length || 0,
      pending: candidates.value.length,
      selected: selected.value.length,
      skipped: parsed.value?.skipped || 0
    }
  })

  // 模板只消费当前页，避免把整份文件传给小程序视图层。
  const pageCount = computed(() => Math.ceil(stats.value.pending / PAGE_SIZE))
  const errorPageCount = computed(() => Math.ceil(stats.value.errors / ERROR_PAGE_SIZE))
  const visibleRows = computed(() => pageSlice(candidates.value, page.value, PAGE_SIZE))
  const visibleErrors = computed(() => pageSlice(parsed.value?.errors || [], errorPage.value, ERROR_PAGE_SIZE))

  function start({ name, data }) {
    if (parsed.value || result.value) return
    existing.value = loadLedgerRecords()
    fileName.value = name
    parsed.value = data
    page.value = 0
    errorPage.value = 0
    showErrors.value = data.errors.length > 0
  }

  function reset() {
    parsed.value = null
    result.value = null
    existing.value = []
    editing.value = null
    fileName.value = ''
  }

  function saveEdit(record) {
    const { rows, errors } = parsed.value
    const index = rows.findIndex(item => item.importLine === record.importLine)
    if (index < 0) {
      const errorIndex = errors.findIndex(item => item.line === record.importLine)
      if (errorIndex < 0) return
      rows.unshift(record)
      errors.splice(errorIndex, 1)
      errorPage.value = Math.max(0, Math.min(errorPage.value, errorPageCount.value - 1))
      page.value = 0
    } else {
      rows.splice(index, 1, record)
    }
    editing.value = null
    // 修正后的交易可能与已有记录重复，最后一页也可能随之消失。
    page.value = Math.max(0, Math.min(page.value, pageCount.value - 1))
  }

  function applyBatchCategory(event) {
    const index = Number(event.detail.value)
    const category = batchCategories[index]
    if (!index || !category) return
    for (const row of visibleRows.value) {
      if (row.type === 'expense' && !row.excluded) row.category = category
    }
  }

  function confirm() {
    if (editing.value !== null || !selected.value.length) return
    const rows = selected.value.map(({ excluded, ...row }) => row)
    const response = commit(rows)
    if (!response) return
    const duplicates = response.duplicates + stats.value.duplicates
    const added = loadLedgerRecords().slice(0, response.added)
    reset()
    result.value = { ...response, duplicates, rows: added }
  }

  return {
    reviewing: computed(() => Boolean(parsed.value)),
    fileName, result, editing, stats,
    page, pageCount, visibleRows,
    showErrors, errorPage, errorPageCount, visibleErrors,
    batchCategories, applyBatchCategory,
    start, reset, saveEdit, confirm
  }
}
