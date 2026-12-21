<template>
  <view>
    <view class="source-tabs">
      <button
        class="bill-btn"
        v-for="item in sources"
        :key="item.key"
        :disabled="busy"
        :class="{ active: source === item.key }"
        @tap="selectSource(item.key)"
      >
        {{ item.label }}
      </button>
    </view>
    <view v-if="source === 'ocr'" class="guide">
      <text>每行一笔，含日期、时间、商户和带正负号的金额。</text>
      <button class="bill-btn primary-button" :disabled="busy" @tap="recognize">
        {{ busy ? '识别中…' : '选择本机截图' }}
      </button>
      <textarea
        v-model="ocrText"
        class="paste-area"
        maxlength="-1"
        placeholder="也可粘贴提取的文字，如：2026-12-02 12:30 芙蓉餐厅 -18.50"
        aria-label="账单识别文本"
      />
      <button class="bill-btn" :disabled="busy || !ocrText.trim()" @tap="parseText(ocrText, '识别文本')">
        核对账单
      </button>
    </view>
    <template v-else>
      <view class="guide">
        <text class="guide-title">先在{{ source === 'wechat' ? '微信支付' : '支付宝' }}导出 CSV</text>
        <text v-if="source === 'wechat'">
          微信 → 我 → 服务 → 钱包 → 账单 → 常见问题 → 下载账单，选择用于个人对账，到账单邮件下载 CSV。
        </text>
        <text v-else>
          支付宝 → 我的 → 账单 → 右上角更多 → 开具交易流水证明或账单明细导出，选择用于个人对账，下载 CSV。
        </text>
        <text>如下载的是 ZIP，请先解压，再选择其中的 CSV 文件。</text>
      </view>
      <view class="file-actions">
        <button class="bill-btn primary-button" :disabled="busy" @tap="chooseFile">
          {{ busy ? '正在读取…' : '选择 CSV 文件' }}
        </button>
        <picker
          :disabled="busy"
          :range="encodings"
          range-key="label"
          :value="encodingIndex"
          @change="encodingIndex = Number($event.detail.value)"
        >
          <view class="encoding">{{ encodings[encodingIndex].label }} ⌄</view>
        </picker>
      </view>
      <button class="bill-btn paste-toggle" @tap="showPaste = !showPaste">
        {{ showPaste ? '收起文本导入' : '或粘贴 CSV 文本' }}
      </button>
      <view v-if="showPaste">
        <textarea
          v-model="pasted"
          class="paste-area"
          maxlength="-1"
          placeholder="粘贴包含表头的 CSV 内容"
          aria-label="CSV 账单文本"
        />
        <button class="bill-btn" :disabled="!pasted.trim() || busy" @tap="parseText(pasted, '粘贴的账单')">
          解析文本
        </button>
      </view>
    </template>
    <text v-if="errorMessage" class="error-message">{{ errorMessage }}</text>
    <text class="privacy-note">文件仅在本机解析，确认后保存账单；收入与转账等不计入消费统计。</text>
  </view>
</template>

<script setup>
import { encodings, useBillSource } from '@/composables/useBillSource'

const emit = defineEmits(['parsed'])
const sources = [
  { key: 'wechat', label: '微信支付' },
  { key: 'alipay', label: '支付宝' },
  { key: 'ocr', label: '截图识别' }
]
const {
  source, selectSource, encodingIndex, busy, errorMessage,
  showPaste, pasted, ocrText, chooseFile, recognize, parseText
} = useBillSource(batch => emit('parsed', batch))
</script>

<style scoped lang="scss">
.bill-btn {
  margin: 0;
  padding: 11px 10px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.5;
  color: $brand-color;
  background: $color-bg-soft;

  &::after { border: 0; }
}

.source-tabs,
.file-actions {
  display: flex;
  gap: 10px;
  align-items: center;

  .bill-btn { flex: 1; }
}

.source-tabs .bill-btn { padding-inline: 4px; }

.bill-btn.active,
.primary-button {
  color: #fff;
  background: $brand-color;
}

.guide {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 16px 0;
  font-size: 13px;
  line-height: 1.8;
  color: $color-text-secondary;
}

.guide-title {
  color: $color-text-primary;
  font-weight: 600;
}

.encoding {
  font-size: 13px;
  padding: 9px 11px;
  border: 1px solid $color-border;
  border-radius: 8px;
  color: $brand-color;
}

.paste-toggle {
  margin-top: 12px;
  padding: 6px 0;
  background: transparent;
  font-size: 13px;
}

.paste-area {
  width: 100%;
  height: 140px;
  margin: 8px 0;
  padding: 10px;
  box-sizing: border-box;
  background: $color-bg-soft;
  border-radius: 10px;
  font-size: 13px;
}

.error-message,
.privacy-note {
  display: block;
  margin-top: 12px;
  font-size: 13px;
  line-height: 1.7;
  color: $color-text-secondary;
}

.error-message { color: $color-error; }
</style>
