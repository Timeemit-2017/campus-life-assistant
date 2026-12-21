<template>
  <view>
    <text>已导入 {{ result.added }} 笔，跳过 {{ result.duplicates }} 笔重复账单。</text>
    <text class="note">本次新增支出 · {{ distribution.located }} 笔已定位</text>
    <view class="maps">
      <view v-for="map in distribution.maps" :key="map.campus" class="campus">
        <view class="preview">
          <image class="base" mode="scaleToFill" :src="map.image" />
          <view v-for="cell in map.cells" :key="cell.id" class="cell" :style="styleFor(cell)" />
        </view>
        <text>{{ map.title }}</text>
      </view>
    </view>
    <view class="actions">
      <button class="bill-btn" @tap="emit('close')">查看账本 →</button>
      <button class="bill-btn" @tap="emit('reset')">继续导入</button>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { campusSpending } from '@/utils/billAnalytics'
import { XMU_PLACES, CAMPUS_META } from '@/utils/xmuMapData'

const props = defineProps({ result: { type: Object, required: true } })
const emit = defineEmits(['close', 'reset'])
const distribution = computed(() => campusSpending(props.result.rows, XMU_PLACES, CAMPUS_META))
function styleFor(cell) {
  return {
    left: cell.x * 100 + '%', top: cell.y * 100 + '%',
    width: cell.size * 100 + '%', height: cell.size * 100 + '%', backgroundColor: cell.color
  }
}
</script>

<style lang="scss" scoped>
.maps, .actions { display: flex; gap: 12px; }
.campus { flex: 1; max-width: 230px; font-size: 12px; text-align: center; }
.note { display: block; font-size: 13px; color: $color-text-secondary; margin: 10px 0; }
.preview { position: relative; padding-bottom: 100%; background: $color-bg-soft; }
.base { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
.cell { position: absolute; opacity: .85; }
.bill-btn { margin: 0; background: transparent; padding: 0; font-size: 14px; color: $brand-color; &::after { border: 0; } }
</style>
