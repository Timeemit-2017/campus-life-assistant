<template>
  <view class="card history-card">
    <view class="card-head">
      <text class="card-head__title">{{ listTitle }}（{{ filteredList.length }}）</text>
      <view class="card-head__actions">
        <button
          v-for="f in filters"
          :key="f.key"
          class="bill-btn filter-tag"
          :class="{ 'is-active': listFilter === f.key }"
          @tap="listFilter = f.key"
        >
          {{ f.label }}
        </button>
        <button
          class="bill-btn export-btn"
          @tap="copyExport"
        >
          导出本月
        </button>
      </view>
    </view>
    <view class="list-search">
      <input
        v-model="query"
        class="input"
        placeholder="搜索商户、备注或订单号"
        aria-label="搜索账单"
      />
      <picker
        class="category-picker"
        :range="availableCategories"
        :value="categoryIndex"
        @change="selectCategory"
      >
        <view class="date-btn">{{ categoryFilter || '全部分类' }} ⌄</view>
      </picker>
    </view>
    <view class="dates">
      <picker mode="date" :value="dateRange.start || currentMonth + '-01'" :end="dateRange.end || '2100-12-31'" @change="dateRange.start = $event.detail.value">
        <view class="date-btn">{{ dateRange.start || '开始日期' }}</view>
      </picker>
      <text>至</text>
      <picker mode="date" :value="dateRange.end || dateRange.start || currentMonth + '-01'" :start="dateRange.start || '1900-01-01'" @change="dateRange.end = $event.detail.value">
        <view class="date-btn">{{ dateRange.end || '结束日期' }}</view>
      </picker>
      <button v-if="dateRange.start || dateRange.end" class="bill-btn filter-tag" @tap="clearDateRange">清除</button>
    </view>
    <view
      v-if="allMonths"
      class="active-filter"
    >
      <text>{{ filterDescription }}</text>
      <button
        class="bill-btn filter-tag"
        @tap="clearMapFilter"
      >
        清除范围
      </button>
    </view>

    <view
      v-if="!filteredList.length"
      class="empty-box"
    >
      <text class="empty-box__symbol">￥</text>
      <text class="empty-box__txt">
        {{ records.length ? '没有符合条件的账单' : '从第一笔校园消费开始' }}
      </text>
      <text class="empty-box__desc">
        {{
          records.length
            ? '试试修改月份、关键词或分类。'
            : '填写金额即可记账，也可以导入微信、支付宝 CSV。'
        }}
      </text>
      <button
        v-if="!records.length"
        class="bill-btn empty-box__btn"
        @tap="fillSampleLedger"
      >
        体验示例账单
      </button>
      <button
        v-else
        class="bill-btn empty-box__btn"
        @tap="clearFilters"
      >
        查看全部
      </button>
    </view>
    <view
      v-for="item in visibleRecords"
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
          <text class="bill-item__cat">{{ item.merchant || item.category }}</text>
          <text class="bill-item__meta">
            {{ item.date }} {{ item.time || '' }} · {{ item.category }}{{ item.note ? ' · ' + item.note : '' }}
          </text>
          <button
            v-if="item.placeId != null || item.place"
            class="bill-btn bill-location"
            @tap="showOnMap(item)"
          >
            ⌖ {{ placeName(item.placeId, item.place) }} ↗
          </button>
          <button
            v-else
            class="bill-btn bill-location is-missing"
            @tap="emit('edit', item)"
          >
            ＋ 补充位置
          </button>
        </view>
      </view>
      <view class="bill-item__right">
        <text
          class="bill-item__amt"
          :class="item.type === 'income' ? 'is-income' : 'is-expense'"
        >
          {{ BILL_SIGNS[item.type] }}¥{{ Number(item.amount).toFixed(2) }}
        </text>
        <text v-if="item.type === 'neutral'" class="neutral-label">不计收支</text>
        <button class="bill-btn bill-item__edit" @tap.stop="emit('edit', item)">编辑</button>
        <button
          class="bill-btn bill-item__del"
          @tap.stop="confirmDelete(item)"
        >
          删除
        </button>
      </view>
    </view>
    <button
      v-if="visibleRecords.length < filteredList.length"
      class="bill-btn empty-box__btn load-more"
      @tap="visibleCount += 50"
    >
      再显示 50 笔（已显示 {{ visibleRecords.length }} / {{ filteredList.length }}）
    </button>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { BILL_SIGNS, getCategoryMeta } from '@/utils/ledger'
import { switchAppTab } from '@/utils/navigation'
import { findPlaceById } from '@/utils/xmuMapData'

const props = defineProps({ ledger: { type: Object, required: true } })
const emit = defineEmits(['edit'])
const {
  records, currentMonth, filteredList, filters, listFilter, availableCategories,
  categoryFilter, query, placeFilter, recordFilter, allMonths, dateRange, clearDateRange,
  copyExport, fillSampleLedger, confirmDelete, clearFilters, clearMapFilter
} = props.ledger
const visibleCount = ref(50)
const visibleRecords = computed(() => filteredList.value.slice(0, visibleCount.value))
const categoryIndex = computed(() => Math.max(0, availableCategories.value.indexOf(categoryFilter.value)))
const listTitle = computed(() => {
  if (recordFilter.value !== null) return '地图所选账单'
  if (placeFilter.value !== null) return '地点账单'
  return dateRange.start || dateRange.end ? '自定义明细' : '本月明细'
})
const filterDescription = computed(() => placeFilter.value !== null
  ? `${placeName(placeFilter.value)} · 全部月份`
  : '地图所选范围 · 含跨月记录'
)

watch(filteredList, () => {
  visibleCount.value = 50
})

function selectCategory(event) {
  const index = Number(event.detail.value)
  categoryFilter.value = index ? availableCategories.value[index] : ''
}

function placeName(id, snapshot) {
  return findPlaceById(id)?.name || snapshot?.name || '地图选点'
}

function showOnMap(item) {
  switchAppTab('map', {
    action: 'bill-place',
    placeId: item.placeId ?? null,
    recordId: item.id
  })
}
</script>

<style lang="scss" scoped src="../pages/ledger/history.scss"></style>
