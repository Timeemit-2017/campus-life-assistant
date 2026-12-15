<template>
  <view class="phone">
    <button v-if="loggedIn" :disabled="busy" class="link" @tap="logout">退出手机登录</button>
    <button v-else-if="!open" class="link" @tap="start">手机号登录</button>
    <template v-else>
      <view class="line">
        <input
          v-model="mobile" type="number" maxlength="11" aria-label="手机号"
          placeholder="手机号" :disabled="sent || busy"
        />
        <button v-if="sent" class="link" :disabled="busy" @tap="start">更换号码</button>
      </view>
      <view v-if="sent" class="line">
        <input v-model="code" type="number" maxlength="6" placeholder="短信验证码" aria-label="短信验证码" />
        <button class="link" :disabled="busy || remaining > 0" @tap="start">
          {{ remaining ? remaining + ' 秒' : '重新获取' }}
        </button>
      </view>
      <view v-if="!sent || retry" class="line">
        <input v-model="imageCode" maxlength="8" placeholder="图形验证码" aria-label="图形验证码" />
        <button class="image-code" :disabled="busy" @tap="refresh">
          <image v-if="picture" mode="aspectFit" :src="picture" aria-label="刷新图形验证码" />
          <text v-else>刷新图形码</text>
        </button>
      </view>
      <view class="line">
        <button class="link" :disabled="busy" @tap="close">取消</button>
        <button v-if="sent" class="primary" :disabled="busy || !code" @tap="login">登录</button>
        <button v-else class="primary" :disabled="busy || !imageCode || remaining > 0" @tap="send">
          {{ remaining ? remaining + ' 秒后可重发' : '获取短信验证码' }}
        </button>
      </view>
    </template>
    <text v-if="error" class="error">{{ error }}</text>
  </view>
</template>

<script setup>
import { onUnmounted, ref } from 'vue'
import { phoneLoginService } from '@/utils/account'

defineProps({ loggedIn: Boolean })
const open = ref(false)
const busy = ref(false)
const sent = ref(false)
const retry = ref(false)
const mobile = ref('')
const code = ref('')
const imageCode = ref('')
const picture = ref('')
const error = ref('')
const remaining = ref(0)
let interval
let service

onUnmounted(() => clearInterval(interval))

function close() {
  open.value = false
  mobile.value = ''
  code.value = ''
  imageCode.value = ''
  picture.value = ''
  error.value = ''
}

function start() {
  open.value = true
  sent.value = false
  retry.value = false
  code.value = ''
  refresh()
}

async function run(action) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (!service) service = phoneLoginService()
    await action()
  } catch (problem) {
    error.value = problem.message || '服务暂时不可用，请稍后再试'
  } finally {
    busy.value = false
  }
}

async function loadPicture() {
  const refreshExisting = Boolean(picture.value)
  picture.value = ''
  imageCode.value = ''
  picture.value = await service.captcha(sent.value, refreshExisting)
}

function refresh() {
  return run(loadPicture)
}

function send() {
  run(async () => {
    try {
      await service.send(mobile.value, imageCode.value)
    } catch (problem) {
      await loadPicture()
      throw problem
    }
    imageCode.value = ''
    picture.value = ''
    sent.value = true
    remaining.value = 60
    clearInterval(interval)
    interval = setInterval(() => {
      remaining.value -= 1
      if (!remaining.value) clearInterval(interval)
    }, 1000)
  })
}

function login() {
  run(async () => {
    try {
      await service.login(mobile.value, code.value, imageCode.value)
      close()
      uni.showToast({ title: '登录成功', icon: 'success' })
    } catch (problem) {
      retry.value = true
      await loadPicture()
      throw problem
    }
  })
}

function logout() {
  run(async () => {
    await service.logout()
    close()
  })
}
</script>

<style scoped lang="scss">
.line { display: flex; gap: 10px; margin-top: 10px; align-items: center; }
input {
  flex: 1;
  min-width: 0;
  background: $color-bg-soft;
  border-radius: 8px;
  padding: 0 10px;
  height: 40px;
  font-size: 14px;
}
button {
  margin: 0;
  padding: 0 6px;
  line-height: 40px;
  font-size: 14px;
  background: transparent;
  color: $brand-color;
  &::after { border: none; }
  &[disabled] { opacity: .6; }
}
.image-code, image { display: block; width: 110px; height: 40px; padding: 0; }
.primary { background: $brand-color; color: white; border-radius: 8px; flex: 1; }
.error { color: $color-error; font-size: 13px; }
</style>
