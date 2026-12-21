<template>
  <view class="review-row" :class="{ excluded: row.excluded }">
    <view class="review-head">
      <button
        class="bill-btn selection"
        :disabled="isEditing"
        :aria-label="row.excluded ? '加入此笔账单' : '跳过此笔账单'"
        @tap="emit('toggle')"
      >
        {{ row.excluded ? '○' : '✓' }}
      </button>
      <view class="review-name">
        <text>{{ row.merchant }}</text>
        <text class="time">{{ row.date }} {{ row.time }} · 第 {{ row.importLine }} 行</text>
      </view>
      <text class="review-amount">{{ sign }}¥{{ Number(row.amount).toFixed(2) }}</text>
    </view>
    <BillCorrection
      v-if="isEditing"
      :row="row"
      @save="emit('save', $event)"
      @cancel="emit('edit', null)"
    />
    <template v-else>
      <view class="review-fields">
        <text>{{ BILL_TYPE_LABELS[row.type] }}</text>
        <picker
          :range="categories"
          :value="Math.max(0, categories.indexOf(row.category))"
          @change="emit('category', categories[Number($event.detail.value)])"
        >
          <view class="category-select">{{ row.category }} ⌄</view>
        </picker>
        <button
          class="bill-btn edit"
          :disabled="editing !== null"
          @tap="emit('edit', row.importLine)"
        >
          编辑此笔
        </button>
      </view>
      <BillPlacePicker
        :model-value="row.placeId"
        :merchant="row.merchant"
        @update:model-value="emit('place', $event)"
      />
    </template>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import BillCorrection from './BillCorrection.vue'
import BillPlacePicker from './BillPlacePicker.vue'
import { BILL_TYPE_LABELS, getBillCategories } from '@/utils/ledger'

const props = defineProps({
  row: { type: Object, required: true },
  editing: { type: Number, default: null }
})
const emit = defineEmits(['save', 'edit', 'toggle', 'category', 'place'])
const isEditing = computed(() => props.editing === props.row.importLine)
const categories = computed(() => getBillCategories(props.row.type))
const sign = computed(() => ({ expense: '−', income: '+' })[props.row.type] || '')
</script>

<style scoped lang="scss">
.review-row {
  padding: 16px 0;
  border-bottom: 1px solid $color-border;

  &.excluded { opacity: .6; }
}

.review-head,
.review-fields {
  display: flex;
  align-items: center;
  gap: 10px;
}

.bill-btn {
  margin: 0;
  padding: 0;
  font-size: 14px;
  line-height: 1.5;
  color: $brand-color;
  background: transparent;

  &::after { border: 0; }
}

.selection {
  width: 30px;
  line-height: 30px;
  flex-shrink: 0;
  border-radius: 50%;
  background: $brand-color-light;
}

.review-name {
  min-width: 0;
  flex: 1;
  font-size: 14px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.time {
  display: block;
  margin-top: 3px;
  font-weight: 400;
  font-size: 12px;
  color: $color-text-secondary;
}

.review-amount {
  font-size: 15px;
  font-weight: 700;
  white-space: nowrap;
}

.review-fields {
  margin: 10px 0;
  font-size: 13px;
  color: $color-text-secondary;
}

.category-select {
  padding: 5px 12px;
  border: 1px solid $color-border;
  border-radius: 8px;
  color: $brand-color;
}

.edit {
  margin-left: auto;
  flex-shrink: 0;
}
</style>
