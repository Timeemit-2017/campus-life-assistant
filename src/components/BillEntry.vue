<template>
  <view class="card entry-card">
    <view class="card-head">
      <text class="card-head__title">{{ editingId ? '编辑账单' : '记一笔' }}</text>
      <button v-if="editingId" class="bill-btn filter-tag" @tap="resetForm()">取消编辑</button>
      <text v-else class="card-hint">只保存在本机</text>
    </view>
    <view class="type-tabs">
      <button
        v-for="type in entryTypes"
        :key="type.key"
        class="bill-btn type-tabs__item"
        :class="{ 'is-active': form.type === type.key }"
        @tap="switchType(type.key)"
      >
        {{ type.label }}
      </button>
    </view>

    <view class="cat-list">
      <button
        v-for="cat in activeCategories"
        :key="cat"
        class="bill-btn cat-pill"
        :class="{ 'is-active': form.category === cat }"
        @tap="form.category = cat"
      >
        <view
          class="cat-pill__dot"
          :style="{ backgroundColor: getCategoryMeta(cat).color }"
        />
        <text>{{ cat }}</text>
      </button>
      <button v-if="form.type === 'expense'" class="bill-btn cat-pill" @tap="addCategory">＋ 自定义</button>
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
        @change="form.date = $event.detail.value"
      >
        <view class="date-btn">{{ form.date }}</view>
      </picker>
    </view>
    <view class="form-row">
      <picker
        mode="time"
        :value="form.time"
        @change="form.time = $event.detail.value"
      >
        <view class="date-btn">{{ form.time }}</view>
      </picker>
      <input
        v-model="form.merchant"
        class="input"
        maxlength="100"
        aria-label="商户或交易对方"
        placeholder="商户 / 交易对方（可选）"
      />
    </view>
    <view class="place-form-row">
      <BillPlacePicker
        :model-value="form.placeId"
        :snapshot="form.place"
        @update:model-value="setPlace"
      />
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
    <button
      class="bill-btn submit-btn"
      @tap="submitRecord"
    >
      {{ editingId ? '保存修改' : `保存${BILL_TYPE_LABELS[form.type]}` }}
    </button>
  </view>
</template>

<script setup>
import { BILL_TYPE_LABELS, getCategoryMeta } from '@/utils/ledger'
import BillPlacePicker from './BillPlacePicker.vue'

const props = defineProps({ ledger: { type: Object, required: true }, amountFocus: Boolean })
const { editingId, form, resetForm, switchType, activeCategories, addCategory, setPlace, submitRecord } = props.ledger
const entryTypes = props.ledger.filters.filter(filter => filter.key !== 'all')
</script>

<style scoped lang="scss">
@use '@/motion.scss' as *;
@import '@/pages/ledger/controls.scss';
.card-hint {
  color: $color-text-secondary;
  font-size: $font-size-xs;
}
.type-tabs {
  display: flex;
  gap: $space-sm;
  margin-bottom: $space-base;
  &__item {
    @include selection-feedback;
    flex: 1;
    text-align: center;
    padding: 12rpx 0;
    border-radius: $radius-sm;
    background: $color-bg-soft;
    color: $color-text-regular;
    font-weight: 600;
    &.is-active {
      background: $brand-color;
      color: #fff;
      font-weight: 700;
    }
  }
}
.cat-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: $space-base;
}
.cat-pill {
  @include selection-feedback;
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
  background: $color-bg-soft;
  border: 2rpx solid $color-border;
  font-size: $font-size-sm;
  color: $color-text-regular;
  &__dot {
    width: 12rpx;
    height: 12rpx;
    border-radius: 999rpx;
  }
  &.is-active {
    background: $brand-color-light;
    border-color: $brand-color;
    color: $brand-deep;
    font-weight: 700;
  }
}
.place-form-row {
  margin-top: $space-sm;
}
.form-row {
  display: flex;
  align-items: center;
  gap: $space-sm;
  margin-top: $space-sm;
}
.submit-btn {
  @include selection-feedback;
  margin-top: 24rpx;
  height: 82rpx;
  line-height: 82rpx;
  padding: 0 $space-lg;
  border-radius: $radius-sm;
  background: $brand-color;
  color: #fff;
  font-size: $font-size-base;
  font-weight: 700;
}
</style>
