<template>
  <view class="page" :class="themeClass" :style="headerStyle">
    <view class="page-heading">
      <text class="page-heading__eyebrow">LEDGER</text>
      <text class="page-heading__title">账单管理</text>
      <view class="heading-actions">
        <button
          class="bill-btn export-btn"
          @tap="showImport = !showImport"
        >
          {{ showImport ? '收起导入' : '导入微信 / 支付宝账单' }}
        </button>
      </view>
    </view>
    <BillImportPanel
      v-if="showImport"
      :commit="importRecords"
      @close="showImport = false"
    />
    <view class="hero-card">
      <view class="month-bar">
        <button
          class="bill-btn month-bar__btn"
          @tap="shiftMonth(-1)"
        >
          ‹ 上月
        </button>
        <text class="month-bar__title">{{ currentMonth }} 账本</text>
        <button
          class="bill-btn month-bar__btn"
          @tap="shiftMonth(1)"
        >
          下月 ›
        </button>
      </view>
      <view class="metrics">
        <view class="metrics__item">
          <text class="metrics__val">¥{{ summary.expense }}</text>
          <text class="metrics__label">本月支出</text>
        </view>
        <view class="metrics__item">
          <text class="metrics__val">¥{{ summary.income }}</text>
          <text class="metrics__label">本月收入</text>
        </view>
        <view class="metrics__item">
          <text class="metrics__val">¥{{ summary.balance }}</text>
          <text class="metrics__label">本月结余</text>
        </view>
      </view>
      <button
        class="bill-btn plain-button budget"
        aria-label="设置月度预算"
        @tap="editBudget()"
      >
        <view class="budget__head">
          <text>月预算 ¥{{ budget }}</text>
          <text
            class="budget__pill"
            :class="budgetStatusClass"
          >
            已用 {{ summary.budgetPercent }}%
          </text>
        </view>
        <view class="budget__track">
          <view
            class="budget__fill"
            :class="budgetStatusClass"
            :style="{ width: Math.min(100, summary.budgetPercent) + '%' }"
          />
        </view>
      </button>
      <view class="category-budgets">
        <picker :range="expenseCategories" @change="editBudget(expenseCategories[Number($event.detail.value)])">
          <view class="budget-option">分类预算 ⌄</view>
        </picker>
        <button v-for="item in categoryProgress" :key="item.name" class="bill-btn budget-option" @tap="editBudget(item.name)">
          {{ item.name }} ¥{{ item.used }} / {{ item.limit }} · {{ item.percent }}%
        </button>
      </view>
    </view>

    <view class="ledger-grid">
      <view class="left-column">
        <view id="record-form">
          <BillEntry :ledger="ledger" :amount-focus="amountFocus" />
        </view>
        <view v-if="summary.categoryStats.length" class="card analysis-card">
          <BillAnalytics :records="records" :summary="summary" :month="currentMonth" @drill="showCategory" />
        </view>
      </view>
      <view id="history"><BillHistory :ledger="ledger" @edit="startEditing" /></view>
    </view>
    <AppTabBar current="ledger" />
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import AppTabBar from '@/components/AppTabBar.vue'
import BillAnalytics from '@/components/BillAnalytics.vue'
import BillEntry from '@/components/BillEntry.vue'
import BillHistory from '@/components/BillHistory.vue'
import BillImportPanel from '@/components/BillImportPanel.vue'
import { consumeTabShortcut } from '@/utils/navigation'
import { getTodayStr } from '@/utils/ledger'
import { useLedger } from '@/composables/useLedger'
import { useAppSettings } from '@/composables/useAppSettings'
import { findPlaceById } from '@/utils/xmuMapData'

const { themeClass, headerStyle } = useAppSettings()
const ledger = useLedger(findPlaceById)
const {
  records, budget, currentMonth, form, summary, expenseCategories, categoryBudgets, budgetStatusClass,
  reloadLedger, shiftMonth, editBudget, editingId, editRecord, applyShortcut, importRecords, drillCategory
} = ledger
const amountFocus = ref(false)
const showImport = ref(false)
const categoryProgress = computed(() => Object.entries(categoryBudgets.value).map(([name, limit]) => {
  const used = summary.value.categoryStats.find(item => item.name === name)?.amount || 0
  return { name, used, limit, percent: Math.floor(Math.round(used * 100) * 100 / Math.round(limit * 100)) }
}))

async function showCategory(slice) {
  drillCategory(slice)
  await nextTick()
  uni.pageScrollTo({ selector: '#history', duration: 200 })
}

async function focusForm() {
  amountFocus.value = false
  await nextTick()
  uni.pageScrollTo({ selector: '#record-form', duration: 200 })
  amountFocus.value = true
}

function startEditing(item) {
  editRecord(item)
  focusForm()
}

let lastSeenToday = getTodayStr()
onShow(async () => {
  const today = getTodayStr()
  if (!editingId.value && form.date === lastSeenToday && !form.amount && !form.note) form.date = today
  lastSeenToday = today
  reloadLedger()
  const shortcut = consumeTabShortcut('ledger')
  applyShortcut(shortcut)
  if (shortcut?.action === 'record') await focusForm()
  if (shortcut?.action === 'place' || shortcut?.action === 'records') {
    await nextTick()
    uni.pageScrollTo({ selector: '#history', duration: 200 })
  }
})
onHide(() => {
  amountFocus.value = false
})
</script>

<style lang="scss" scoped src="./index.scss"></style>
