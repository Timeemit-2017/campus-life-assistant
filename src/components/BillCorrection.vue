<template>
  <view class="correction">
    <input class="correction-input" v-model="draft.merchant" placeholder="交易对方" aria-label="修正交易对方" />
    <view class="row">
      <picker class="correction-picker" mode="date" :value="draft.date || getTodayStr()" @change="draft.date = $event.detail.value">
        <view>{{ draft.date || '选择日期' }}</view>
      </picker>
      <picker class="correction-picker" mode="time" :value="draft.time || '12:00'" @change="draft.time = $event.detail.value">
        <view>{{ draft.time || '选择时间' }}</view>
      </picker>
    </view>
    <view class="row">
      <picker class="correction-picker" :range="labels" :value="Math.max(0, types.indexOf(draft.type))" @change="changeType">
        <view>{{ BILL_TYPE_LABELS[draft.type] || '选择方向' }} ⌄</view>
      </picker>
      <input class="correction-input" v-model="draft.amount" type="digit" placeholder="金额（元）" aria-label="修正金额" />
    </view>
    <input class="correction-input" v-model="draft.sourceOrderId" placeholder="订单号（可选）" aria-label="订单号" />
    <input class="correction-input" v-model="draft.note" placeholder="备注（可选）" aria-label="备注" />
    <text v-if="error" class="error">{{ error }}</text>
    <view class="row">
      <button class="bill-btn" @tap="emit('cancel')">取消</button>
      <button class="bill-btn save" @tap="submit">保存修正</button>
    </view>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { BILL_TYPE_LABELS, getTodayStr } from '@/utils/ledger'
import { createMerchantMatcher, inferBillCategory } from '@/utils/billImport'
import { correctedBill } from '@/utils/billScreenshot'
import { XMU_PLACES } from '@/utils/xmuMapData'

const props = defineProps({ row: { type: Object, required: true } })
const emit = defineEmits(['save', 'cancel'])
const draft = reactive({ ...props.row, amount: String(props.row.amount ?? '') })
const error = ref('')
const types = Object.keys(BILL_TYPE_LABELS)
const labels = Object.values(BILL_TYPE_LABELS)

function changeType(event) {
  draft.type = types[Number(event.detail.value)]
}

function submit() {
  try {
    const row = correctedBill(draft)
    if (row.merchant !== props.row.merchant) row.placeId = createMerchantMatcher(XMU_PLACES)(row.merchant)
    if (row.type !== props.row.type || row.merchant !== props.row.merchant) {
      row.category = inferBillCategory(row.merchant, row.note, row.type)
    }
    emit('save', row)
  } catch (problem) {
    error.value = problem.message
  }
}
</script>

<style scoped lang="scss">
.correction { display: flex; flex-direction: column; gap: 8px; margin: 12px 0; font-size: 14px; color: $color-text-primary; }
.row { display: flex; align-items: center; gap: 8px; }
.correction-input, .correction-picker { min-width: 0; padding: 10px 8px; background: $color-bg-card; border: 1px solid $color-border; border-radius: 8px; }
.row .correction-input, .correction-picker, .bill-btn { flex: 1; }
.bill-btn { font-size: 14px; margin: 0; &::after { border: 0; } }
.save { background: $brand-color; color: white; }
.error { color: $color-error; }
</style>
