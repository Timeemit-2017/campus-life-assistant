import { computed, reactive, ref, watch } from 'vue'
import { useAppSettings } from '../../composables/useAppSettings.js'
import { dateKey, minutesToTime, timeToMinutes } from '../../utils/xmuSchedule.js'

export const QUICK_BILL_TYPES = ['expense', 'income']

function scheduleDraft(title) {
  const start = new Date(Date.now() + 30 * 60000)
  start.setMinutes(start.getMinutes() > 30 ? 60 : 30, 0, 0)
  const minutes = start.getHours() * 60 + start.getMinutes()
  return {
    title,
    date: dateKey(start),
    startTime: minutesToTime(minutes),
    endTime: minutesToTime(Math.min(1439, minutes + 60))
  }
}

export function usePlaceQuickForms(props, options = {}) {
  const { settings } = useAppSettings()
  const panel = ref('')
  const wheelOpen = ref(false)
  const scheduleForm = reactive({})
  const ledgerForm = reactive({})
  const ledgerCategories = computed(
    () => settings.value.quickBillCategories[ledgerForm.type] || []
  )

  watch(
    () => [props.open, props.anchor, props.place?.id],
    () => {
      if (options.isClosing?.value) return
      panel.value = ''
      wheelOpen.value = false
    }
  )

  function setLedgerType(type) {
    ledgerForm.type = type
    const options = settings.value.quickBillCategories[type] || []
    ledgerForm.category = options[0] || '其他'
  }

  function openForm(type) {
    const name = props.place?.name || ''
    if (type === 'schedule') {
      Object.assign(scheduleForm, scheduleDraft(name))
    } else {
      setLedgerType('expense')
      Object.assign(ledgerForm, { amount: '', date: dateKey(), note: name ? `在${name}` : '' })
    }
    panel.value = type
  }

  function onStartTimeChange(time) {
    const start = timeToMinutes(scheduleForm.startTime)
    const end = timeToMinutes(scheduleForm.endTime)
    const next = timeToMinutes(time)
    scheduleForm.startTime = time
    if (start === null || end === null || next === null || next < end) return

    // 开始时间移过原结束时间时保留时长，最晚到当天 23:59。
    const duration = Math.max(1, end - start)
    scheduleForm.endTime = minutesToTime(Math.min(1439, next + duration))
  }

  return {
    panel, wheelOpen, openForm, scheduleForm, onStartTimeChange,
    ledgerForm, ledgerCategories, setLedgerType
  }
}
