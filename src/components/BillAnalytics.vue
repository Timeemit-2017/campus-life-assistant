<template>
  <view class="analytics">
    <view class="heading">
      <text class="title">支出趋势</text>
      <view class="tabs">
      <button class="bill-btn" v-for="tab in periods" :key="tab.key" :class="{ active: tab.key === period }" @tap="period = tab.key">
          {{ tab.label }}
        </button>
      </view>
    </view>
    <view class="changes">
      <text>月环比 {{ comparison.lastMonth }}</text>
      <text>月同比 {{ comparison.lastYear }}</text>
    </view>
    <view class="bars">
      <button
        v-for="(item, i) in trend" :key="item.start" class="bill-btn bar"
        :class="{ selected: selected === i }" :aria-label="item.start + '起支出' + item.amount + '元'"
        @tap="selected = i"
      >
        <view class="bar-body">
          <view class="bar-value" :style="{ height: item.percent + '%' }" />
        </view>
        <text class="bar-label">{{ period !== 'day' || i % 5 === 0 ? item.label : '' }}</text>
      </button>
    </view>
    <text v-if="selection" class="caption">
      {{ selection.start }}{{ selection.start === selection.end ? '' : ' 至 ' + selection.end }} · ¥{{ selection.amount.toFixed(2) }}
    </text>

    <text class="title section">支出分类</text>
    <view class="category-chart">
      <view class="donut" :style="{ background: gradient }" @tap="selectAngle">
        <view class="center">{{ slices[0].percent }}%</view>
      </view>
      <view class="legend">
        <button class="bill-btn" v-for="slice in slices" :key="slice.name" @tap="emit('drill', slice)">
          <view class="legend__row">
            <view class="dot" :style="{ background: slice.color }" />
            <text class="name">{{ slice.name }}</text>
            <text>{{ slice.percent }}% ›</text>
          </view>
          <view class="legend__track">
            <view
              class="legend__fill"
              :style="{ width: slice.percent + '%', backgroundColor: slice.color }"
            />
          </view>
        </button>
      </view>
    </view>
    <template v-if="ranking.length">
      <text class="title section">消费商户排行</text>
      <view v-for="row in ranking" :key="row.name" class="merchant">
        <view class="heading"><text class="name">{{ row.name }}</text><text>¥{{ row.amount.toFixed(2) }}</text></view>
        <view class="track"><view class="fill" :style="{ width: row.percent + '%' }" /></view>
      </view>
    </template>
    <BillReport :month="month" :summary="summary" :comparison="comparison" :locations="locations" />
  </view>
</template>

<script setup>
import { computed, getCurrentInstance, ref, watch } from 'vue'
import BillReport from './BillReport.vue'
import { categorySlices, campusSpending, merchantRanking, monthComparison, spendingTrend } from '@/utils/billAnalytics'
import { CAMPUS_META, XMU_PLACES } from '@/utils/xmuMapData'

const props = defineProps({
  records: { type: Array, required: true },
  summary: { type: Object, required: true },
  month: { type: String, required: true }
})
const emit = defineEmits(['drill'])
const instance = getCurrentInstance().proxy
const periods = [{ key: 'day', label: '日' }, { key: 'week', label: '周' }, { key: 'month', label: '月' }]
const period = ref('day')
const selected = ref(null)
const trend = computed(() => spendingTrend(props.records, props.month, period.value))
const selection = computed(() => trend.value[selected.value])
const comparison = computed(() => monthComparison(props.records, props.month))
const slices = computed(() => categorySlices(props.summary.categoryStats))
const gradient = computed(() => 'conic-gradient(' +
  slices.value.map(item => item.color + ' ' + item.start + '% ' + item.end + '%').join(', ') + ')')
const ranking = computed(() => merchantRanking(props.summary.monthList))
const locations = computed(() => campusSpending(props.summary.monthList, XMU_PLACES, CAMPUS_META))

watch(trend, items => {
  const highest = Math.max(...items.map(row => row.amount))
  selected.value = items.findIndex(item => item.amount === highest)
}, { immediate: true })

function selectAngle(event) {
  const point = event.changedTouches?.[0] || event.detail
  uni.createSelectorQuery().in(instance).select('.donut').boundingClientRect(rect => {
    if (!rect) return
    const dx = (point.clientX ?? point.x) - rect.left - rect.width / 2
    const dy = (point.clientY ?? point.y) - rect.top - rect.height / 2
    if (Math.hypot(dx, dy) < rect.width * 0.32) return
    const percent = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1 * 100
    const slice = slices.value.find(item => percent < item.end)
    if (slice) emit('drill', slice)
  }).exec()
}
</script>

<style lang="scss" scoped>
.bill-btn {
  margin: 0; padding: 0; border-radius: 0; font-size: inherit; line-height: 1.5;
  color: inherit; background: transparent;
  &::after { border: 0; }
}
.analytics { font-size: 13px; }
.title { display: block; font-weight: 700; font-size: 16px; }
.section { margin: 20px 0 12px; }
.heading, .changes { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.changes, .caption { margin-top: 6px; font-size: 12px; color: $color-text-secondary; flex-wrap: wrap; }
.caption { display: block; min-height: 18px; }
.tabs {
  display: flex; background: $color-bg-soft; border-radius: 8px;
  .bill-btn { padding: 5px 12px; border-radius: 8px; }
  .active { background: $brand-color; color: #fff; }
}
.bars { display: flex; margin-top: 16px; }
.bar {
  flex: 1; min-width: 0; overflow: visible; font-size: 11px; color: $color-text-secondary;
  .bar-label { display: block; height: 18px; }
}
.bar-body { height: 98px; display: flex; justify-content: center; align-items: flex-end; border-bottom: 1px solid $color-border; margin-bottom: 6px; }
.bar-value { background: #a8c4ca; width: 70%; max-width: 28px; border-radius: 4px 4px 0 0; }
.selected .bar-value { background: $brand-color; }
.category-chart { display: flex; align-items: center; gap: 18px; }
.donut { width: 116px; height: 116px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
.center { background: $color-bg-card; width: 76px; height: 76px; line-height: 76px; text-align: center; font-size: 18px; font-weight: 700; border-radius: 50%; }
.legend {
  flex: 1; min-width: 0;
  .bill-btn { width: 100%; text-align: left; padding: 5px 0; }
}
.legend__row { display: flex; align-items: center; gap: 6px; }
.legend__track {
  height: 4px;
  margin: 4px 0 0 14px;
  border-radius: 999px;
  background: $color-bg-soft;
  overflow: hidden;
}
.legend__fill { height: 100%; border-radius: inherit; }
.name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.merchant { margin-bottom: 10px; }
.track { height: 6px; margin-top: 5px; border-radius: 6px; background: $color-bg-soft; }
.fill { height: 100%; border-radius: inherit; background: #5d9086; }
</style>
