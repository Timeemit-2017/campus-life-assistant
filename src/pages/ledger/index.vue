<template>
  <view class="page">
    <view class="page-heading">
      <text class="page-heading__eyebrow">LEDGER</text>
      <text class="page-heading__title">生活记账</text>
      <text class="page-heading__desc">按月记录日常收支、预算进度与分类占比。</text>
    </view>
    <view class="hero-card">
      <view class="month-bar">
        <button
          class="month-bar__btn"
          @tap="shiftMonth(-1)"
        >
          ‹ 上月
        </button>
        <text class="month-bar__title">{{ currentMonth }} 账本</text>
        <button
          class="month-bar__btn"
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
        class="plain-button budget"
        aria-label="设置月度预算"
        @tap="editBudget"
      >
        <view class="budget__head">
          <text>月预算 ¥{{ budget }}（点击修改）</text>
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
    </view>

    <view class="ledger-grid">
      <view
        id="record-form"
        class="card entry-card"
      >
        <view class="card-head">
          <text class="card-head__title">记一笔</text>
          <text class="card-hint">记录今日收支</text>
        </view>
        <view class="type-tabs">
          <button
            class="type-tabs__item"
            :class="{ 'is-active': form.type === 'expense' }"
            @tap="switchType('expense')"
          >
            支出
          </button>
          <button
            class="type-tabs__item"
            :class="{ 'is-active': form.type === 'income' }"
            @tap="switchType('income')"
          >
            收入
          </button>
        </view>

        <view class="cat-list">
          <button
            v-for="cat in activeCategories"
            :key="cat"
            class="cat-pill"
            :class="{ 'is-active': form.category === cat }"
            @tap="form.category = cat"
          >
            <view
              class="cat-pill__dot"
              :style="{ backgroundColor: getCategoryMeta(cat).color }"
            />
            <text>{{ cat }}</text>
          </button>
        </view>

        <view class="form-row">
          <input
            v-model="form.amount"
            class="input"
            type="digit"
            :focus="amountFocus"
            maxlength="12"
            aria-label="金额（元）"
            placeholder="金额（元）"
            @confirm="submitRecord"
          />
          <picker
            mode="date"
            :value="form.date"
            @change="onDateChange"
          >
            <view class="date-btn">{{ form.date }}</view>
          </picker>
        </view>

        <view class="form-row">
          <input
            v-model="form.note"
            class="input"
            maxlength="60"
            aria-label="账单备注"
            placeholder="备注，如：芙蓉餐厅午饭"
            @confirm="submitRecord"
          />
        </view>
        <view
          v-if="form.place"
          class="place-chip"
        >
          <view class="place-chip__body">
            <text class="place-chip__label">地图选点</text>
            <text class="place-chip__name">{{ form.place.name || '未命名地点' }}</text>
          </view>
          <button
            class="plain-button place-chip__clear"
            @tap="clearPlace"
          >
            清除
          </button>
        </view>
        <button
          class="submit-btn"
          @tap="submitRecord"
        >
          保存{{ form.type === 'income' ? '收入' : '支出' }}
        </button>
      </view>

      <view
        v-if="summary.categoryStats.length"
        class="card analysis-card"
      >
        <view class="card-head">
          <text class="card-head__title">支出分类占比</text>
        </view>
        <view
          v-for="stat in summary.categoryStats"
          :key="stat.name"
          class="stat-row"
        >
          <text class="stat-row__name">{{ stat.name }}</text>
          <view class="stat-row__bar">
            <view
              class="stat-row__fill"
              :style="{ width: stat.percent + '%', backgroundColor: stat.color }"
            />
          </view>
          <text class="stat-row__val">¥{{ stat.amount }} ({{ stat.percent }}%)</text>
        </view>
      </view>

      <view class="card history-card">
        <view class="card-head">
          <text class="card-head__title">本月明细（{{ filteredList.length }}）</text>
          <view class="card-head__actions">
            <button
              v-for="f in filters"
              :key="f.key"
              class="filter-tag"
              :class="{ 'is-active': listFilter === f.key }"
              @tap="listFilter = f.key"
            >
              {{ f.label }}
            </button>
            <button
              class="export-btn"
              @tap="copyExport"
            >
              导出
            </button>
          </view>
        </view>

        <view
          v-if="!filteredList.length"
          class="empty-box"
        >
          <text class="empty-box__symbol">￥</text>
          <text class="empty-box__txt">
            {{ summary.monthList.length ? '这个分类下还没有记录' : '本月暂无记账记录' }}
          </text>
          <text class="empty-box__desc">
            {{
              summary.monthList.length
                ? '切换“全部”查看本月账单。'
                : '填写金额与分类即可记一笔，也可先填入示例账单。'
            }}
          </text>
          <button
            v-if="!summary.monthList.length"
            class="empty-box__btn"
            @tap="fillSampleLedger"
          >
            体验示例账单
          </button>
          <button
            v-else
            class="empty-box__btn"
            @tap="listFilter = 'all'"
          >
            查看全部
          </button>
        </view>
        <view
          v-for="item in filteredList"
          :key="item.id"
          class="bill-item"
          @longpress="confirmDelete(item)"
        >
          <view class="bill-item__left">
            <view
              class="bill-badge"
              :style="{
                backgroundColor: getCategoryMeta(item.category).bg,
                color: getCategoryMeta(item.category).color
              }"
            >
              <text>{{ item.category.slice(0, 1) }}</text>
            </view>
            <view class="bill-item__text">
              <text class="bill-item__cat">{{ item.category }}</text>
              <text class="bill-item__meta">
                {{ item.date }}{{ item.note ? ' · ' + item.note : ''
                }}{{ item.place?.name ? ' · 📍' + item.place.name : '' }}
              </text>
            </view>
          </view>
          <view class="bill-item__right">
            <text
              class="bill-item__amt"
              :class="item.type === 'income' ? 'is-income' : 'is-expense'"
            >
              {{ item.type === 'income' ? '+' : '-' }}¥{{ Number(item.amount).toFixed(2) }}
            </text>
            <button
              class="bill-item__del"
              @tap.stop="confirmDelete(item)"
            >
              删除
            </button>
          </view>
        </view>
      </view>
    </view>

    <AppTabBar current="ledger" />
  </view>
</template>

<script setup>
import { nextTick, ref } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import AppTabBar from '@/components/AppTabBar.vue'
import { consumeQuickAction } from '@/utils/storage'
import { getTodayStr, getCategoryMeta } from '@/utils/ledger'
import { useLedger } from '@/composables/useLedger'

const {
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
} = useLedger()
const amountFocus = ref(false)
let lastSeenToday = getTodayStr()
onShow(async () => {
  const today = getTodayStr()
  const hasDraft = applyLedgerDraft()
  // 必须无条件消费一次，否则短路求值会把跳转意图留在存储里，下次进页重复滚动
  const quickAction = consumeQuickAction('ledger')
  if (form.date === lastSeenToday && !form.amount && !form.note) form.date = today
  lastSeenToday = today
  reloadLedger()
  if (hasDraft || quickAction === 'record') {
    amountFocus.value = false
    await nextTick()
    uni.pageScrollTo({ selector: '#record-form', duration: 200 })
    amountFocus.value = true
  }
})
onHide(() => {
  amountFocus.value = false
})
</script>

<style lang="scss" scoped src="./index.scss"></style>
