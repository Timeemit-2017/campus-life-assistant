import { computed, reactive, ref } from 'vue'
import {
  BILL_TYPE_LABELS,
  createSampleRecords,
  filterLedgerRecords,
  formatLedgerExport,
  getBillCategories,
  getCurrentTime,
  getMonthStr,
  getTodayStr,
  isValidDate,
  isValidTime,
  loadLedgerRecords,
  newestBillFirst,
  parseAmount,
  rememberBillMerchants,
  saveLedgerRecords,
  summarizeMonth
} from '../utils/ledger.js'
import { useLedgerSettings } from './useLedgerSettings.js'
import { partitionBillImport } from '../utils/billImport.js'

const toast = (title) => uni.showToast({ title, icon: 'none' })
const newId = () => `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
const filters = [
  { key: 'all', label: '全部' },
  ...Object.entries(BILL_TYPE_LABELS).map(([key, label]) => ({ key, label }))
]

function formFields(draft = {}) {
  const type = draft.type || 'expense'
  const categories = getBillCategories(type)
  return {
    type,
    category: categories.includes(draft.category) ? draft.category : categories[0],
    amount: String(draft.amount ?? ''),
    date: isValidDate(draft.date) ? draft.date : getTodayStr(),
    time: draft.time || getCurrentTime(),
    merchant: draft.merchant || '',
    note: draft.note || '',
    placeId: draft.placeId ?? draft.place?.placeId ?? null,
    place: draft.place || null
  }
}

function latestMonth(records) {
  let latest = ''
  for (const record of records) {
    if (record.date > latest) latest = record.date
  }
  return latest.slice(0, 7) || getMonthStr()
}

export function useLedger(findPlaceById) {
  const records = ref(loadLedgerRecords())
  const currentMonth = ref(getMonthStr())
  const listFilter = ref('all')
  const query = ref('')
  const categoryFilter = ref('')
  const groupedCategories = ref([])
  const dateRange = reactive({ start: '', end: '' })
  const placeFilter = ref(null)
  const recordFilter = ref(null)
  const editingId = ref(null)
  const form = reactive(formFields())
  const { addCategory, editBudget, reloadSettings, budget, expenseCategories, categoryBudgets } = useLedgerSettings(form)
  const activeCategories = computed(() => form.type === 'expense' ? expenseCategories.value : getBillCategories(form.type))
  const summary = computed(() => summarizeMonth(records.value, currentMonth.value, budget.value))
  const budgetStatusClass = computed(() => {
    const used = summary.value.budgetPercent
    if (used >= 100) return 'is-danger'
    return used >= 80 ? 'is-warn' : ''
  })

  // 地图下钻允许跨月，仅改变明细，不改变顶部月度统计和导出范围。
  const allMonths = computed(() => placeFilter.value !== null || recordFilter.value !== null)
  const listSource = computed(() => {
    if (!allMonths.value && !dateRange.start && !dateRange.end) return summary.value.monthList
    const selected = recordFilter.value && new Set(recordFilter.value)
    return records.value
      .filter((item) => selected ? selected.has(item.id) : !allMonths.value || item.placeId === placeFilter.value)
      .sort(newestBillFirst)
  })
  const availableCategories = computed(() => [
    '全部分类',
    ...new Set(listSource.value.map((item) => item.category))
  ])
  const filteredList = computed(() => {
    const grouped = categoryFilter.value === '其余分类'
    const list = filterLedgerRecords(listSource.value, {
      type: listFilter.value,
      category: grouped ? '' : categoryFilter.value,
      ...dateRange,
      query: query.value
    })
    return grouped ? list.filter(item => groupedCategories.value.includes(item.category)) : list
  })

  function drillCategory(slice) {
    clearFilters()
    listFilter.value = 'expense'
    categoryFilter.value = slice.name
    groupedCategories.value = slice.categories
  }

  function switchType(type) {
    form.type = type
    form.category = getBillCategories(type)[0]
  }

  function dateInMonth(month, baseDate) {
    const today = getTodayStr()
    if (month === today.slice(0, 7)) return today
    const [year, monthNumber] = month.split('-').map(Number)
    const maxDay = new Date(year, monthNumber, 0).getDate()
    const day = isValidDate(baseDate) ? Math.min(Number(baseDate.slice(8, 10)), maxDay) : 1
    return `${month}-${String(day).padStart(2, '0')}`
  }

  function shiftMonth(delta) {
    if (categoryFilter.value === '其余分类') categoryFilter.value = ''
    currentMonth.value = getMonthStr(delta, currentMonth.value)
    if (!editingId.value) form.date = dateInMonth(currentMonth.value, form.date)
    clearDateRange()
    clearMapFilter()
  }

  function clearDateRange() {
    dateRange.start = ''
    dateRange.end = ''
  }

  function clearMapFilter() {
    placeFilter.value = null
    recordFilter.value = null
  }

  function clearFilters() {
    listFilter.value = 'all'
    categoryFilter.value = ''
    query.value = ''
    clearDateRange()
    clearMapFilter()
  }

  function resetForm(placeId = null, draft = {}) {
    editingId.value = null
    Object.assign(form, formFields({ ...draft, placeId }))
  }

  function editRecord(record) {
    editingId.value = record.id
    Object.assign(form, formFields(record), {
      category: record.category,
      time: record.time || '00:00'
    })
  }

  function setPlace(placeId) {
    form.placeId = placeId
    form.place = null
  }

  function placeSnapshot() {
    // 自由选点没有 POI 编号，只要没换地点，就保留原始坐标。
    if (form.place && (form.place.placeId ?? null) === form.placeId) return { ...form.place }
    const place = findPlaceById?.(form.placeId)
    if (!place) return null
    const { id, name, campus, lat, lng, x, y } = place
    return { placeId: id, name, campus, lat, lng, x, y }
  }

  function applyShortcut(shortcut) {
    if (!shortcut) return
    if (shortcut.action === 'record') {
      resetForm(shortcut.placeId, shortcut.draft)
      return
    }
    if (shortcut.action !== 'records' && shortcut.action !== 'place') return
    clearFilters()
    if (shortcut.action === 'place') placeFilter.value = shortcut.placeId ?? null
    else recordFilter.value = shortcut.recordIds || []
    currentMonth.value = latestMonth(listSource.value)
  }

  function persistRecords(next) {
    if (!saveLedgerRecords(next)) {
      toast('保存失败，请检查设备存储后重试')
      return false
    }
    records.value = next
    return true
  }

  function fillSampleLedger() {
    if (summary.value.monthList.length) return
    if (!persistRecords([...createSampleRecords(currentMonth.value), ...records.value])) return
    clearFilters()
    toast('已填入示例账单')
  }

  function submitRecord() {
    const amount = parseAmount(form.amount)
    if (amount === null) return toast('金额须大于 0，最多两位小数')
    if (!isValidDate(form.date) || !isValidTime(form.time)) return toast('请选择有效的日期和时间')

    const original = records.value.find((item) => item.id === editingId.value)
    const record = {
      ...original,
      ...form,
      id: original?.id ?? newId(),
      amount,
      merchant: form.merchant.trim(),
      note: form.note.trim(),
      place: placeSnapshot(),
      source: original?.source || 'manual',
      createdAt: original?.createdAt ?? Date.now()
    }
    const next = original
      ? records.value.map((item) => item.id === original.id ? record : item)
      : [record, ...records.value]
    if (!persistRecords(next)) return false

    const remembered = rememberBillMerchants([record])
    currentMonth.value = form.date.slice(0, 7)
    clearFilters()
    resetForm()
    const success = original ? '账单已更新' : '已记录'
    toast(remembered ? success : '账单已保存，商户偏好保存失败')
    return true
  }

  function confirmDelete(item) {
    uni.showModal({
      title: '删除账单',
      content: `确定删除「${item.merchant || item.category} ¥${Number(item.amount).toFixed(2)}」？`,
      success({ confirm }) {
        if (!confirm) return
        if (!persistRecords(records.value.filter((record) => record.id !== item.id))) return
        if (editingId.value === item.id) resetForm()
        toast('账单已删除')
      }
    })
  }

  function importRecords(rows) {
    // 从预览到确认之间可能已经通过地图快记写入了新账单。
    const existing = loadLedgerRecords()
    const { fresh, duplicates } = partitionBillImport(rows, existing)
    if (!fresh.length) {
      toast('所选账单均已存在，无需重复导入')
      return { added: 0, duplicates: duplicates.length }
    }
    const added = fresh.map(({ importLine, ...record }) => ({
      ...record,
      id: newId(),
      createdAt: Date.now()
    }))
    if (!persistRecords([...added, ...existing])) return null
    currentMonth.value = latestMonth(added)
    clearFilters()
    if (!rememberBillMerchants(added)) toast('账单已导入，商户偏好保存失败')
    return { added: added.length, duplicates: duplicates.length }
  }

  function copyExport() {
    if (!summary.value.monthList.length) return toast('本月暂无账单可导出')
    uni.setClipboardData({
      data: formatLedgerExport(currentMonth.value, summary.value),
      success: () => toast('已复制本月账单'),
      fail: () => toast('复制失败，请允许剪贴板访问后重试')
    })
  }

  function reloadLedger() {
    records.value = loadLedgerRecords()
    reloadSettings()
  }

  return {
    expenseCategories, categoryBudgets, addCategory, dateRange, clearDateRange, drillCategory,
    records, budget, currentMonth, summary, budgetStatusClass,
    listFilter, filters, query, categoryFilter, placeFilter, recordFilter,
    availableCategories, allMonths, filteredList, clearFilters, clearMapFilter,
    editingId, form, activeCategories, switchType, setPlace, editRecord, resetForm,
    reloadLedger, shiftMonth, fillSampleLedger, submitRecord, confirmDelete,
    editBudget, copyExport, applyShortcut, importRecords
  }
}
