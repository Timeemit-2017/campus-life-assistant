<template>
  <view v-if="count > 1" class="pagination">
    <button class="bill-btn" :disabled="disabled || modelValue === 0" @tap="go(-1)">上一页</button>
    <text>{{ modelValue + 1 }} / {{ count }}</text>
    <button class="bill-btn" :disabled="disabled || modelValue >= count - 1" @tap="go(1)">下一页</button>
  </view>
</template>

<script setup>
import { nextTick } from 'vue'

const props = defineProps({
  modelValue: { type: Number, required: true },
  count: { type: Number, required: true },
  disabled: Boolean,
  target: { type: String, required: true }
})
const emit = defineEmits(['update:modelValue'])

async function go(delta) {
  emit('update:modelValue', props.modelValue + delta)
  await nextTick()
  uni.pageScrollTo({ selector: props.target, duration: 180 })
}
</script>

<style scoped lang="scss">
.pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 14px 0;
  font-size: 13px;
}

.bill-btn {
  margin: 0;
  background: $color-bg-soft;
  padding: 7px 14px;
  font-size: 14px;
  line-height: 1.5;

  &::after { border: 0; }
}
</style>
