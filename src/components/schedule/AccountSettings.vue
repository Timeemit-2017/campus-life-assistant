<template>
  <view>
    <view class="settings-block">
      <text class="settings-block__title">账号</text>
      <view class="account-row">
        <view class="account-avatar">{{ accountInitial }}</view>
        <view class="account-main">
          <text class="account-name">{{ account.nickname }}</text>
          <text class="account-meta">{{ accountLabel }}</text>
        </view>
        <button
          class="settings-link"
          @tap="editNickname"
        >
          改名
        </button>
      </view>
      <!-- #ifdef MP-WEIXIN -->
      <button
        v-if="account.provider !== 'wechat'"
        class="settings-cloud__btn"
        @tap="wechatLogin"
      >
        微信登录
      </button>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <PhoneLogin v-if="phoneEnabled" :logged-in="account.provider === 'phone'" />
      <!-- #endif -->
    </view>

    <view class="settings-block">
      <text class="settings-block__title">日程云备份</text>
      <text v-if="!cloudReady" class="settings-note">云服务未连接，本机数据可照常使用。</text>
      <text v-else-if="!canBackup" class="settings-note">登录微信或手机账号后可备份日程。</text>
      <template v-else>
        <text class="settings-note">仅备份已保存的日程、学期设置和调课记录。</text>
        <view class="settings-cloud">
          <button :class="{ 'is-disabled': cloudBusy }" class="settings-cloud__btn" :disabled="cloudBusy" @tap="backupToCloud">
            备份到云端
          </button>
          <button :class="{ 'is-disabled': cloudBusy }" class="settings-cloud__btn" :disabled="cloudBusy" @tap="restoreFromCloud">
            从云端恢复
          </button>
        </view>
        <text v-if="cloudMessage" class="settings-note is-cloud">{{ cloudMessage }}</text>
        <button :class="{ 'is-disabled': cloudBusy }" class="remove-backup" :disabled="cloudBusy" @tap="confirmDeleteBackup">
          删除云端备份
        </button>
      </template>
    </view>
    <LocalDataPanel v-if="!cloudBusy" />
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import LocalDataPanel from './LocalDataPanel.vue'
import PhoneLogin from './PhoneLogin.vue'
import { loadScheduleShifts } from '@/utils/schedule'
import {
  backupSchedule, cloudAvailable, deleteScheduleBackup, getCloudClientKey, restoreSchedule
} from '@/utils/scheduleCloud'
import { ensureAccount, loginWithWechat, phoneLoginEnabled, updateNickname } from '@/utils/account'

const props = defineProps({
  settings: { type: Object, required: true },
  entries: { type: Array, required: true }
})
const emit = defineEmits(['restore'])
const account = ref(ensureAccount())
const accountInitial = computed(() => account.value.avatar || Array.from(account.value.nickname || '本')[0])
const accountLabel = computed(() => ({ wechat: '微信账号', phone: '手机账号' })[account.value.provider] || '本地账号')
const phoneEnabled = phoneLoginEnabled()

const cloudReady = cloudAvailable()
const canBackup = computed(() => Boolean(getCloudClientKey(account.value)))
const cloudBusy = ref(false)
const cloudMessage = ref('')

function accountUpdated(profile) {
  if (profile.userId !== account.value.userId) cloudMessage.value = ''
  account.value = profile
}

uni.$on('account:updated', accountUpdated)
onUnmounted(() => uni.$off('account:updated', accountUpdated))

function editNickname() {
  uni.showModal({
    title: '修改昵称',
    editable: true,
    placeholderText: account.value.nickname,
    success: (result) => {
      if (!result.confirm) return
      account.value = updateNickname(result.content)
    }
  })
}

async function wechatLogin() {
  try {
    await loginWithWechat()
    uni.showToast({ title: '微信登录成功', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message, icon: 'none', duration: 3000 })
  }
}

async function runCloudTask(message, task) {
  if (cloudBusy.value) return
  cloudBusy.value = true
  cloudMessage.value = message
  try {
    cloudMessage.value = await task()
  } catch (error) {
    cloudMessage.value = error.message
  } finally {
    cloudBusy.value = false
  }
}

function backupToCloud() {
  return runCloudTask('正在备份…', async () => {
    const result = await backupSchedule(props.entries, props.settings, loadScheduleShifts())
    return `已备份 ${result.count} 条日程`
  })
}

function restoreFromCloud() {
  return runCloudTask('正在读取云端…', async () => {
    const data = await restoreSchedule()
    if (!data) return '云端暂无备份'
    const { confirm } = await uni.showModal({
      title: '恢复课表备份',
      content: `将用云端的 ${data.entries.length} 条日程、设置和调课记录覆盖本机数据。确定恢复吗？`
    })
    if (confirm) emit('restore', data)
    return ''
  })
}

function confirmDeleteBackup() {
  const owner = account.value.userId
  uni.showModal({
    title: '删除云端备份？',
    content: '当前账号的日程备份将永久删除。本机数据不受影响。',
    confirmText: '永久删除',
    confirmColor: '#b42318',
    success: ({ confirm }) => {
      if (!confirm || owner !== account.value.userId) return
      runCloudTask('正在删除…', async () => {
        await deleteScheduleBackup()
        return '云端备份已删除'
      })
    }
  })
}
</script>

<style lang="scss" scoped>
@import './settingsBlock.scss';
.account-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}
.account-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: $brand-color;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}
.account-main {
  flex: 1;
  min-width: 0;
}
.account-name {
  display: block;
  overflow-wrap: anywhere;
  font-size: 14px;
  font-weight: 750;
}
.account-meta {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: $color-text-secondary;
}
.settings-cloud {
  display: flex;
  gap: 10px;
  margin-top: 10px;
}
.settings-cloud__btn {
  flex: 1;
  padding: 10px 0;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-card;
  color: $brand-deep;
  font-size: 12px;
  font-weight: 700;
  &.is-disabled {
    opacity: 0.5;
  }
}
.remove-backup {
  margin-top: 12px;
  padding: 6px 0;
  font-size: 13px;
  background: transparent;
  color: $color-error;
}
</style>
