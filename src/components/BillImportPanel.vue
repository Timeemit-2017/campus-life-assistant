<template>
  <view id="import-panel" class="import-panel">
    <view class="panel-head">
      <view>
        <text class="eyebrow">IMPORT</text>
        <text class="title">导入账单</text>
      </view>
      <button class="bill-btn" @tap="$emit('close')">收起</button>
    </view>

    <BillImportSource v-show="!reviewing && !result" @parsed="start" />
    <BillImportResult v-if="result" :result="result" @close="$emit('close')" @reset="reset" />

    <template v-else-if="reviewing">
      <text class="filename">{{ fileName }}</text>
      <view class="summary-grid">
        <view v-for="(label, key) in summaryLabels" :key="key">
          <text class="summary-count">{{ stats[key] }}</text>
          <text>{{ label }}</text>
        </view>
      </view>
      <text class="note">重复率 {{ stats.rate }}% · 已排除 {{ stats.skipped }} 笔关闭/失败交易</text>

      <view v-if="stats.errors" id="review-errors" class="error-list">
        <button class="bill-btn" :disabled="editing !== null" @tap="showErrors = !showErrors">
          {{ showErrors ? '收起' : '查看' }}异常行（未修正将跳过）
        </button>
        <template v-if="showErrors">
          <view v-for="error in visibleErrors" :key="error.line" class="row-error">
            <text class="error-line">第 {{ error.line }} 行 · {{ error.message }}</text>
            <text class="error-line">{{ error.preview }}</text>
            <BillCorrection
              v-if="editing === error.line"
              :row="error.draft"
              @save="saveEdit"
              @cancel="editing = null"
            />
            <button class="bill-btn" v-else :disabled="editing !== null" @tap="editing = error.line">
              补录此行
            </button>
          </view>
          <BillImportPager
            v-model="errorPage"
            :count="errorPageCount"
            :disabled="editing !== null"
            target="#review-errors"
          />
        </template>
      </view>

      <template v-if="stats.pending">
        <view id="review-start" class="review-toolbar">
          <text>核对分类与地点</text>
          <picker
            :range="batchCategories"
            :disabled="editing !== null"
            @change="applyBatchCategory"
          >
            <view class="encoding">本页批量分类 ⌄</view>
          </picker>
        </view>
        <BillImportRow
          v-for="item in visibleRows"
          :key="item.importLine"
          :row="item"
          :editing="editing"
          @toggle="item.excluded = !item.excluded"
          @category="item.category = $event"
          @place="item.placeId = $event"
          @edit="editing = $event"
          @save="saveEdit"
        />
        <BillImportPager
          v-model="page"
          :count="pageCount"
          :disabled="editing !== null"
          target="#review-start"
        />
      </template>
      <text v-else class="nothing-new">
        {{ stats.recognized ? '这些账单均已存在，无需再次导入。' : '没有可导入的账单，请检查内容与异常行。' }}
      </text>

      <view class="confirm-actions">
        <button class="bill-btn" @tap="reset">重新选择</button>
        <button
          v-if="stats.pending"
          class="bill-btn primary-button"
          :disabled="!stats.selected || editing !== null"
          @tap="submit"
        >
          确认导入 {{ stats.selected }} 笔
        </button>
      </view>
      <text class="note">已确认的商户分类与位置会在下次导入时沿用。</text>
    </template>
  </view>
</template>

<script setup>
import { nextTick } from 'vue'
import BillCorrection from './BillCorrection.vue'
import BillImportPager from './BillImportPager.vue'
import BillImportResult from './BillImportResult.vue'
import BillImportRow from './BillImportRow.vue'
import BillImportSource from './BillImportSource.vue'
import { useBillImportReview } from '@/composables/useBillImportReview'

const props = defineProps({ commit: { type: Function, required: true } })
defineEmits(['close'])

const summaryLabels = {
  recognized: '可识别',
  duplicates: '重复',
  errors: '异常行',
  pending: '待确认'
}
const {
  reviewing, fileName, result, editing, stats,
  page, pageCount, visibleRows,
  showErrors, errorPage, errorPageCount, visibleErrors,
  batchCategories, applyBatchCategory,
  start, reset, saveEdit, confirm
} = useBillImportReview(rows => props.commit(rows))

async function submit() {
  confirm()
  if (!result.value) return
  await nextTick()
  uni.pageScrollTo({ selector: '#import-panel', duration: 200 })
}
</script>

<style scoped lang="scss">
.import-panel {
  padding: 18px;
  margin-top: 18px;
  border: 1px solid $color-border;
  background: $color-bg-card;
  border-radius: 18px;
}

.bill-btn {
  margin: 0;
  padding: 6px 0;
  font-size: 14px;
  line-height: 1.5;
  background: transparent;
  color: $brand-color;

  &::after { border: 0; }
}

.panel-head,
.review-toolbar,
.confirm-actions,
.summary-grid {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.panel-head { margin-bottom: 18px; }

.eyebrow {
  display: block;
  font-size: 10px;
  color: $color-text-secondary;
}

.title {
  display: block;
  font-size: 19px;
  font-weight: 700;
  margin-top: 3px;
}

.filename {
  display: block;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.summary-grid,
.note {
  margin-top: 12px;
  font-size: 12px;
  color: $color-text-secondary;
}

.note {
  display: block;
  line-height: 1.7;
}

.summary-count {
  display: block;
  color: $color-text-primary;
  font-size: 22px;
  font-weight: 700;
}

.review-toolbar {
  margin: 20px 0 8px;
  font-weight: 600;
  font-size: 14px;
}

.encoding {
  padding: 9px 11px;
  font-size: 13px;
  border: 1px solid $color-border;
  border-radius: 8px;
  color: $brand-color;
}

.error-list {
  margin-top: 12px;
  padding: 10px;
  border-radius: 10px;
  background: #fff4e8;
  color: #8c5b2e;

  .bill-btn { color: inherit; }
}

.row-error {
  margin-top: 9px;
  font-size: 13px;

  .error-line {
    display: block;
    overflow-wrap: anywhere;
  }
}

.confirm-actions {
  margin-top: 20px;

  .bill-btn {
    flex: 1;
    padding: 11px 6px;
    border-radius: 10px;
    font-weight: 600;
    background: $color-bg-soft;
  }

  .primary-button {
    flex: 1.4;
    background: $brand-color;
    color: #fff;
  }
}

.nothing-new {
  display: block;
  margin-top: 20px;
  color: $color-text-secondary;
  font-size: 14px;
}

@media (min-width: 900px) {
  .import-panel {
    max-width: 760px;
    padding: 24px;
    margin-left: auto;
    margin-right: auto;
  }
}
</style>
