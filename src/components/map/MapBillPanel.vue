<template>
  <view class="bill-map-panel" :class="{ 'is-collapsed': !expanded }">
    <view class="bill-heading">
      <view>
        <text class="bill-title">账单地图</text>
        <text class="bill-caption">{{ campusName }} · {{ rangeLabel }}</text>
      </view>
      <MapButton icon="close" label="关闭账单图层" @activate="emit('close')" />
    </view>

    <view class="bill-segments">
      <MapButton
        class="bill-mode"
        v-for="item in modes"
        :key="item.key"
        :active="mode === item.key"
        toggle
        @activate="emit('update:mode', item.key)"
      >
        {{ item.label }}
      </MapButton>
    </view>
    <view class="bill-filters">
      <picker :range="periods" range-key="label" :value="periodIndex" @change="selectPeriod">
        <view class="bill-picker">{{ periods[periodIndex].label }} ⌄</view>
      </picker>
      <picker :range="categories" :value="categories.indexOf(category)" @change="selectCategory">
        <view class="bill-picker">{{ category }} ⌄</view>
      </picker>
      <picker v-if="mode === 'bills'" :range="types" range-key="label" :value="typeIndex" @change="selectType">
        <view class="bill-picker">{{ types[typeIndex].label }} ⌄</view>
      </picker>
    </view>
    <view v-if="period === 'custom'" class="bill-filters">
      <picker mode="date" :value="start" @change="emit('update:start', $event.detail.value)">
        <view class="bill-picker">{{ start || '开始日期' }}</view>
      </picker>
      <text>至</text>
      <picker mode="date" :value="end" @change="emit('update:end', $event.detail.value)">
        <view class="bill-picker">{{ end || '结束日期' }}</view>
      </picker>
    </view>
    <text v-if="start && end && start > end" class="bill-caption bill-warning">
      结束日期不能早于开始日期
    </text>
    <view v-if="mode === 'heat'" class="heat-key">
      <MapButton class="bill-mode" :active="metric === 'amount'" toggle @activate="emit('update:metric', 'amount')">
        消费金额
      </MapButton>
      <MapButton class="bill-mode" :active="metric === 'count'" toggle @activate="emit('update:metric', 'count')">
        消费笔数
      </MapButton>
      <view class="heat-gradient" />
      <text>低 → 高</text>
    </view>

    <view class="bill-total">
      <text class="bill-detail">¥{{ total.toFixed(2) }}</text>
      <text class="bill-detail">{{ count }} 笔 · {{ groups.length }} 个地点</text>
    </view>
    <view v-if="selectedCell" class="cell-detail">
      <view class="bill-heading">
        <text>所选格网 · {{ selectedCell.count }} 笔</text>
        <MapButton label="取消选择格网" icon="close" :size="16" @activate="emit('clear-cell')" />
      </view>
      <text class="bill-caption">{{ selectedCell.names.join('、') }}</text>
      <MapButton class="bill-open" @activate="emit('records', selectedCell.recordIds)">
        ¥{{ selectedCell.amount.toFixed(2) }} · 查看全部账单 →
      </MapButton>
    </view>
    <view v-else-if="!groups.length" class="bill-empty">此范围没有带地点的账单</view>
    <view v-else class="bill-place-list">
      <MapButton
        v-for="group in groups.slice(0, maxPlaces)"
        :key="group.id"
        class="bill-place"
        @activate="emit('select', group)"
      >
        <text class="bill-detail">{{ group.name }}</text>
        <text class="bill-detail">¥{{ group.amount.toFixed(2) }} · {{ group.count }} 笔 →</text>
      </MapButton>
      <text v-if="groups.length > maxPlaces" class="bill-detail bill-caption">
        地图上另有 {{ groups.length - maxPlaces }} 个地点
      </text>
    </view>
    <MapButton v-if="unlocated" class="bill-unlocated" @activate="emit('unlocated')">
      {{ unlocated }} 笔账单待补充位置 →
    </MapButton>
    <text v-if="mode === 'heat'" class="bill-caption bill-help">仅统计支出</text>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import MapButton from '../MapButton.vue'

defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  mode: String,
  metric: String,
  period: String,
  start: String,
  end: String,
  rangeLabel: String,
  category: String,
  type: String,
  campusName: String,
  categories: Array,
  groups: Array,
  unlocated: Number,
  selectedCell: Object,
  expanded: Boolean
})
const emit = defineEmits([
  'close', 'update:mode', 'update:metric', 'period', 'update:start', 'update:end',
  'update:category', 'update:type', 'clear-cell', 'records', 'select', 'unlocated'
])

const maxPlaces = 6
const modes = [
  { key: 'bills', label: '地点账单' },
  { key: 'heat', label: '消费热力' }
]
const periods = [
  { key: 'month', label: '本月' },
  { key: 'week', label: '本周' },
  { key: 'term', label: '本学期' },
  { key: 'all', label: '全部时间' },
  { key: 'custom', label: '自定义' }
]
const types = [
  { key: 'expense', label: '支出' },
  { key: 'income', label: '收入' },
  { key: 'neutral', label: '中性交易' }
]

const periodIndex = computed(() => periods.findIndex(item => item.key === props.period))
const typeIndex = computed(() => types.findIndex(item => item.key === props.type))
const total = computed(() => props.groups.reduce((sum, group) => sum + group.cents, 0) / 100)
const count = computed(() => props.groups.reduce((sum, group) => sum + group.count, 0))

function selectPeriod(event) {
  emit('period', periods[event.detail.value].key)
}

function selectCategory(event) {
  emit('update:category', props.categories[event.detail.value])
}

function selectType(event) {
  emit('update:type', types[event.detail.value].key)
}
</script>

<style scoped lang="scss" src="./MapBillPanel.scss"></style>
