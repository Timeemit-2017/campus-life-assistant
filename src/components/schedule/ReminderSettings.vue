<template>
  <view>
    <view class="settings-block">
      <text class="settings-block__title">提前提醒（分钟）</text>
      <view class="settings-grid">
        <view v-for="(name, key) in kinds" :key="key" class="settings-field">
          <text class="field-label">{{ name }}</text>
          <input
            :value="minutes[key]"
            type="number"
            :aria-label="name + '提前分钟'"
            class="settings-input"
            @input="emit('change-minutes', key, $event.detail.value)"
          />
        </view>
      </view>
      <text class="settings-note">填 0 关闭常规提醒。考试另有提前一天的提醒。</text>
    </view>

    <view class="settings-block">
      <button class="settings-toggle" @tap="emit('change-quiet', 'enabled', !quiet.enabled)">
        <text>免打扰时段</text>
        <view class="settings-switch" :class="{ on: quiet.enabled }"><view class="switch-knob" /></view>
      </button>
      <view v-if="quiet.enabled" class="settings-grid is-time">
        <view v-for="(name, key) in times" :key="key" class="settings-field">
          <text class="field-label">{{ name }}</text>
          <picker
            mode="time"
            :value="quiet[key]"
            @change="emit('change-quiet', key, $event.detail.value)"
          >
            <view class="settings-input">{{ quiet[key] }} ▾</view>
          </picker>
        </view>
      </view>
      <text class="settings-note">免打扰期间不会弹出提醒。</text>
    </view>

    <view class="settings-block">
      <text class="settings-block__title">提醒权限</text>
      <!-- #ifdef H5 -->
      <text class="settings-note">提醒需要保持页面打开。允许浏览器通知后，切到其他标签页也能收到消息。</text>
      <button
        class="settings-link"
        :disabled="permission === 'granted' || permission === 'unsupported'"
        @tap="enableNotifications"
      >
        {{ permissionLabels[permission] || '开启浏览器通知' }}
      </button>
      <!-- #endif -->
      <!-- #ifndef H5 -->
      <text class="settings-note">仅在应用打开时提醒。</text>
      <!-- #endif -->
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { notificationPermission, requestNotificationPermission } from '@/utils/reminders'

defineProps({
  minutes: { type: Object, required: true },
  quiet: { type: Object, required: true }
})
const emit = defineEmits(['change-minutes', 'change-quiet'])
const kinds = { class: '课程', exam: '考试', event: '活动' }
const times = { start: '开始', end: '结束' }
const permissionLabels = {
  granted: '浏览器通知已开启',
  denied: '通知被拒绝，点击重试',
  unsupported: '当前浏览器不支持通知'
}
const permission = ref(notificationPermission())
async function enableNotifications() {
  permission.value = await requestNotificationPermission()
  if (permission.value === 'denied') uni.showToast({ title: '请在浏览器设置中允许通知', icon: 'none' })
}
</script>

<style lang="scss" scoped>
@import './settingsBlock.scss';
.settings-input {
  margin-top: 8px;
  padding: 10px 12px;
  border: 1px solid $color-border;
  border-radius: 11px;
  background: $color-bg-soft;
  font-size: 14px;
  color: $color-text-primary;
}
.settings-grid {
  display: flex;
  gap: 10px;
  margin-top: 8px;
  &.is-time {
    margin-top: 10px;
  }
}
.settings-field {
  flex: 1;
  min-width: 0;
  .field-label {
    display: block;
    font-size: 12px;
    color: $color-text-secondary;
    margin-bottom: 4px;
  }
}
.settings-toggle {
  width: 100%;
  padding: 0;
  background: transparent;
  &::after { border: none; }
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 700;
  color: $color-text-primary;
}
.settings-switch {
  width: 40px;
  height: 22px;
  border-radius: 999px;
  background: $color-border;
  padding: 2px;
  box-sizing: border-box;
  transition: background 0.18s;
  .switch-knob {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.18s;
  }
  &.on {
    background: $brand-color;
    .switch-knob {
      transform: translateX(18px);
    }
  }
}
</style>
