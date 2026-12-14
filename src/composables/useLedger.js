import { computed, reactive, ref } from 'vue'
import { STORAGE_KEYS, getStorage, removeStorage } from '@/utils/storage'
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  createSampleRecords,
  formatLedgerExport,
  getMonthStr,
  getTodayStr,
  loadLedgerRecords,
  loadMonthlyBudget,
  parseAmount,
  isValidDate,
  saveLedgerRecords,
  saveMonthlyBudget,
  summarizeMonth
} from '@/utils/ledger'

export function useLedger() {
  const records = ref(loadLedgerRecords())
  const budget = ref(loadMonthlyBudget())
  const currentMonth = ref(getMonthStr(0))
  const listFilter = ref('all')
  const filters = [
    { key: 'all', label: '全部' },
    { key: 'expense', label: '支出' },
    { key: 'income', label: '收入' }
  ]

  const form = reactive({
    type: 'expense',
    category: EXPENSE_CATEGORIES[0],
    amount: '',
    date: getTodayStr(),
    note: '',
    place: null
  })

  const activeCategories = computed(() =>
    form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  )
  const summary = computed(() => summarizeMonth(records.value, currentMonth.value, budget.value))
  const filteredList = computed(() =>
    listFilter.value === 'all'
      ? summary.value.monthList
      : summary.value.monthList.filter((item) => item.type === listFilter.value)
  )
  const budgetStatusClass = computed(() =>
    summary.value.budgetPercent >= 100
      ? 'is-danger'
      : summary.value.budgetPercent >= 80
        ? 'is-warn'
        : ''
  )

  function switchType(type) {
    form.type = type
    form.category = type === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
  }
  function shiftMonth(delta) {
    currentMonth.value = getMonthStr(delta, currentMonth.value)
  }
  function onDateChange(e) {
    form.date = e.detail.value
  }

  /** 读取地图选点写入的记账草稿（一次性消费）；返回是否应用了草稿。 */
  function applyLedgerDraft() {
    const draft = getStorage(STORAGE_KEYS.LEDGER_DRAFT, null)
    if (!draft || typeof draft !== 'object') return false
    removeStorage(STORAGE_KEYS.LEDGER_DRAFT)
    const type = draft.type === 'income' ? 'income' : 'expense'
    const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
    form.type = type
    form.category = categories.includes(draft.category) ? draft.category : categories[0]
    if (draft.amount !== undefined && draft.amount !== null) form.amount = String(draft.amount)
    if (isValidDate(draft.date)) form.date = draft.date
    form.note = draft.note || ''
    form.place = {
      placeId: draft.placeId ?? null,
      name: draft.placeName || '',
      campus: draft.campus || '',
      lat: Number.isFinite(draft.lat) ? draft.lat : null,
      lng: Number.isFinite(draft.lng) ? draft.lng : null
    }
    return true
  }
  function clearPlace() {
    form.place = null
  }

  function fillSampleLedger() {
    if (summary.value.monthList.length) return
    const sample = createSampleRecords(currentMonth.value)
    if (!persistRecords([...sample, ...records.value])) return
    listFilter.value = 'all'
    uni.showToast({ title: '已填入示例账单', icon: 'success' })
  }

  function submitRecord() {
    const num = parseAmount(form.amount)
    if (num === null) {
      uni.showToast({ title: '金额须大于 0，最多两位小数', icon: 'none' })
      return
    }
    if (!isValidDate(form.date)) {
      uni.showToast({ title: '请选择有效的记账日期', icon: 'none' })
      return
    }
    const next = [
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: form.type,
        category: form.category,
        amount: num,
        date: form.date,
        note: form.note.trim(),
        place: form.place || null,
        createdAt: Date.now()
      },
      ...records.value
    ]
    if (!persistRecords(next)) return
    currentMonth.value = form.date.slice(0, 7)
    listFilter.value = 'all'
    form.amount = ''
    form.note = ''
    form.place = null
    uni.showToast({ title: '已记录', icon: 'success' })
  }

  function persistRecords(next) {
    if (!saveLedgerRecords(next)) {
      uni.showToast({ title: '保存失败，请检查设备存储后重试', icon: 'none' })
      return false
    }
    records.value = next
    return true
  }

  function confirmDelete(item) {
    uni.showModal({
      title: '删除账单',
      content: `确定删除「${item.category} ¥${Number(item.amount).toFixed(2)}」？`,
      success: (res) => {
        if (!res.confirm) return
        if (persistRecords(records.value.filter((r) => r.id !== item.id))) {
          uni.showToast({ title: '账单已删除', icon: 'success' })
        }
      }
    })
  }

  function editBudget() {
    uni.showModal({
      title: '设置月度预算（元）',
      editable: true,
      placeholderText: String(budget.value),
      success: (res) => {
        if (!res.confirm) return
        const amount = parseAmount(res.content)
        if (amount === null) {
          uni.showToast({ title: '预算须大于 0，最多两位小数', icon: 'none' })
          return
        }
        if (!saveMonthlyBudget(amount)) {
          uni.showToast({ title: '预算保存失败，请重试', icon: 'none' })
          return
        }
        budget.value = loadMonthlyBudget()
      }
    })
  }

  function copyExport() {
    if (!summary.value.monthList.length) {
      uni.showToast({ title: '本月暂无账单可导出', icon: 'none' })
      return
    }
    uni.setClipboardData({
      data: formatLedgerExport(currentMonth.value, summary.value),
      success: () => uni.showToast({ title: '已复制本月账单', icon: 'success' }),
      fail: () => uni.showToast({ title: '复制失败，请允许剪贴板访问后重试', icon: 'none' })
    })
  }

  function reloadLedger() {
    records.value = loadLedgerRecords()
    budget.value = loadMonthlyBudget()
  }
  return {
    budget,
    currentMonth,
    listFilter,
    filters,
    form,
    activeCategories,
    summary,
    filteredList,
    budgetStatusClass,
    applyLedgerDraft,
    clearPlace,
    reloadLedger,
    switchType,
    shiftMonth,
    onDateChange,
    fillSampleLedger,
    submitRecord,
    confirmDelete,
    editBudget,
    copyExport
  }
}
