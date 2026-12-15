import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { CAMPUS_META, XMU_PLACES } from '@/utils/xmuMapData'
import {
  getBillCategories, getCurrentTime, getTodayStr, isValidDate,
  loadLedgerRecords, parseAmount, saveLedgerRecords
} from '@/utils/ledger'
import { billDateRange, billPlace, buildBillHeatCells, filterMapBills, groupBillsByPlace } from '@/utils/billMap'
import { switchAppTab } from '@/utils/navigation'

const lookup = new Map(XMU_PLACES.map((place) => [place.id, place]))
const toast = (title) => uni.showToast({ title, icon: 'none' })

export function useBillMap(campus, zoomLevel, settings) {
  const records = shallowRef([])
  const billLayer = ref('places')
  const billPeriod = ref('month')
  const billRange = reactive(billDateRange('month', getTodayStr()))
  const billType = ref('expense')
  const billCategory = ref('全部分类')
  const heatMetric = ref('amount')
  const selectedCell = ref(null)
  const showingBills = computed(() => billLayer.value !== 'places')
  const billCategories = computed(() => [
    '全部分类', ...new Set(records.value.map((item) => item.category).filter(Boolean))
  ])
  const scopedBills = computed(() => {
    if (!showingBills.value) return records.value
    return filterMapBills(records.value, {
      ...billRange,
      category: billCategory.value,
      type: billLayer.value === 'heat' ? 'expense' : billType.value
    })
  })
  const mappedBills = computed(() =>
    groupBillsByPlace(scopedBills.value, XMU_PLACES, campus.value, CAMPUS_META)
  )
  const heatCells = computed(() =>
    buildBillHeatCells(mappedBills.value.groups, zoomLevel.value, heatMetric.value)
  )
  const billRangeLabel = computed(() => {
    if (!showingBills.value || (!billRange.start && !billRange.end)) return '全部时间'
    return `${billRange.start || '最早'} 至 ${billRange.end || '今天'}`
  })

  watch([scopedBills, campus, zoomLevel, billLayer], () => {
    selectedCell.value = null
  })

  function setBillPeriod(period) {
    billPeriod.value = period
    if (period === 'custom') return
    Object.assign(billRange, billDateRange(period, getTodayStr(), settings.value.termStart))
  }

  function reloadBills() {
    records.value = loadLedgerRecords()
    setBillPeriod(billPeriod.value)
    if (!billCategories.value.includes(billCategory.value)) billCategory.value = '全部分类'
  }

  function locateBill({ recordId, placeId }) {
    const record = records.value.find((item) => item.id === recordId)
    const place = billPlace(record || { placeId }, lookup, CAMPUS_META)
    if (!place) {
      toast('未找到该账单的地点，请重新选择')
      return null
    }
    billLayer.value = 'bills'
    billCategory.value = '全部分类'
    billType.value = record?.type || 'expense'
    if (record) {
      billPeriod.value = 'custom'
      Object.assign(billRange, billDateRange('month', record.date))
    } else setBillPeriod('all')
    return place
  }

  function draftForPin(action, payload) {
    const { place, coords, nx, ny } = action
    const type = payload.type === 'income' ? 'income' : 'expense'
    const categories = getBillCategories(type)
    const placeId = place?.id ?? null
    return {
      type,
      category: categories.includes(payload.category) ? payload.category : categories[0],
      amount: String(payload.amount ?? '').trim(),
      date: isValidDate(payload.date) ? payload.date : getTodayStr(),
      time: getCurrentTime(),
      note: String(payload.note || '').trim(),
      placeId,
      place: {
        placeId, campus: campus.value, name: place?.name || '地图选点',
        lat: coords?.lat ?? null, lng: coords?.lng ?? null,
        x: place?.x ?? nx, y: place?.y ?? ny
      }
    }
  }

  function savePinBill(action, payload) {
    const draft = draftForPin(action, payload)
    const amount = parseAmount(draft.amount)
    if (amount === null) {
      toast('金额须大于 0，最多两位小数')
      return false
    }
    const record = {
      ...draft, amount, source: 'manual', merchant: '',
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      createdAt: Date.now()
    }
    const next = [record, ...loadLedgerRecords()]
    if (!saveLedgerRecords(next)) {
      toast('保存失败，请检查设备存储后重试')
      return false
    }
    records.value = next
    toast('已记账')
    return true
  }

  function editPinBill(action, payload) {
    const draft = draftForPin(action, payload)
    switchAppTab('ledger', { action: 'record', placeId: draft.placeId, draft })
  }

  function openBillRecords(recordIds) {
    switchAppTab('ledger', { action: 'records', recordIds })
  }

  return {
    billLayer, showingBills, billPeriod, billRange, billType, billCategory, heatMetric,
    selectedCell, billCategories, mappedBills, heatCells, billRangeLabel,
    setBillPeriod, reloadBills, locateBill, savePinBill, editPinBill, openBillRecords
  }
}
