<template>
  <view
    class="app-nav"
    role="navigation"
    aria-label="主导航"
  >
    <view class="app-nav__brand">
      <view class="app-nav__logo">
        <image
          class="app-nav__crest"
          :src="ICONS.xmuCrest"
          mode="aspectFit"
        />
      </view>
      <view>
        <text class="app-nav__name">校园生活助手</text>
        <text class="app-nav__subtitle">厦门大学 · 校园服务</text>
      </view>
    </view>
    <text class="app-nav__caption">功能导航</text>
    <view class="app-nav__items">
      <button
        v-for="item in tabs"
        :key="item.key"
        class="plain-button app-nav__item"
        :class="{ 'is-active': current === item.key }"
        :aria-current="current === item.key ? 'page' : undefined"
        @tap="switchPage(item)"
      >
        <view class="app-nav__icon-wrap">
          <image
            class="app-nav__icon"
            :src="current === item.key ? item.icon.active : item.icon.idle"
            mode="aspectFit"
          />
        </view>
        <text class="app-nav__label">{{ item.label }}</text>
        <text
          v-if="item.key === 'resume' && activeBadge > 0"
          class="app-nav__badge"
        >
          {{ activeBadge > 99 ? '99+' : activeBadge }}
        </text>
        <text class="app-nav__arrow">›</text>
      </button>
    </view>
    <view class="app-nav__footer">
      <view class="app-nav__footer-mark">XMU</view>
      <text>厦门大学 · 思明 / 翔安</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ICONS, NAV_ICONS } from '@/utils/icons'
import { loadJobApplications, summarizeJobApplications } from '@/utils/resume'

const props = defineProps({
  current: { type: String, required: true },
  badgeCount: { type: Number, default: -1 }
})
const switching = ref(false)
const activeBadge = computed(() =>
  props.badgeCount >= 0
    ? props.badgeCount
    : summarizeJobApplications(loadJobApplications()).activeCount
)
const tabs = [
  { key: 'map', label: '世界', url: '/pages/map/index', icon: NAV_ICONS.index },
  { key: 'ledger', label: '账单管理', url: '/pages/ledger/index', icon: NAV_ICONS.ledger },
  { key: 'schedule', label: '日程课表', url: '/pages/schedule/index', icon: NAV_ICONS.schedule },
  // { key: 'setting', label: '设置', url: '/pages/index/index', icon: NAV_ICONS.index },
  // { key: 'map', label: '校园导航', url: '/pages/map/index', icon: NAV_ICONS.map },
  // { key: 'resume', label: '简历投递', url: '/pages/resume/index', icon: NAV_ICONS.resume }
]
function switchPage(item) {
  if (props.current === item.key || switching.value) return
  switching.value = true
  uni.switchTab({
    url: item.url,
    fail: () => uni.showToast({ title: '页面打开失败，请重试', icon: 'none' }),
    complete: () => {
      switching.value = false
    }
  })
}
</script>

<style lang="scss" scoped>
.app-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 99;
  background: rgba(255, 255, 255, 0.97);
  border-top: 1px solid $color-border;
  padding: 10rpx 16rpx calc(10rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.app-nav__items {
  display: flex;
}
.app-nav__item {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 94rpx;
  gap: 4rpx;
  color: $color-text-regular;
  border-radius: 18rpx;
  transition: background 0.18s;
}
.app-nav__badge {
  position: absolute;
  top: 8rpx;
  right: 20%;
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 8rpx;
  border-radius: 999rpx;
  background: $color-warning;
  color: #fff;
  font-size: 18rpx;
  font-weight: 700;
  line-height: 30rpx;
  text-align: center;
  box-sizing: border-box;
}
.app-nav__icon-wrap {
  padding: 4rpx 28rpx;
  border-radius: 20rpx;
  display: flex;
}
.app-nav__icon {
  width: 40rpx;
  height: 40rpx;
}
.app-nav__label {
  font-size: 22rpx;
  white-space: nowrap;
}
.is-active {
  color: $brand-deep;
  font-weight: 700;
  .app-nav__icon-wrap {
    background: $brand-color-light;
  }
}
.app-nav__brand,
.app-nav__caption,
.app-nav__footer,
.app-nav__arrow {
  display: none;
}
/* #ifdef H5 */
@media (min-width: 900px) {
  .app-nav {
    top: 0;
    right: auto;
    width: 216px;
    padding: 32px 18px;
    border-top: 0;
    border-right: 1px solid $color-border;
    display: flex;
    flex-direction: column;
  }
  .app-nav__brand {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 42px 4px;
  }
  .app-nav__logo {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: $brand-color;
    flex-shrink: 0;
  }
  .app-nav__crest {
    width: 24px;
    height: 24px;
  }
  .app-nav__name {
    display: block;
    font-size: 15px;
    font-weight: 700;
  }
  .app-nav__subtitle {
    display: block;
    font-size: 10px;
    color: $color-text-secondary;
    margin-top: 2px;
  }
  .app-nav__caption {
    display: block;
    padding-left: 14px;
    margin-bottom: 14px;
    font-size: 11px;
    letter-spacing: 2px;
    color: $color-text-secondary;
  }
  .app-nav__badge {
    position: static;
    margin-left: auto;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    font-size: 11px;
    line-height: 20px;
  }
  .app-nav__items {
    flex-direction: column;
    gap: 8px;
  }
  .app-nav__item {
    flex: none;
    flex-direction: row;
    justify-content: flex-start;
    gap: 12px;
    min-height: 48px;
    padding: 0 14px;
    border-radius: 12px;
  }
  .app-nav__item:hover {
    background: $color-bg-soft;
  }
  .app-nav__icon-wrap {
    padding: 0;
    background: transparent !important;
  }
  .app-nav__icon {
    width: 21px;
    height: 21px;
  }
  .app-nav__label {
    font-size: 14px;
  }
  .is-active,
  .is-active:hover {
    background: $brand-color-light;
  }
  .is-active .app-nav__arrow {
    display: block;
    margin-left: auto;
  }
  .is-active .app-nav__badge + .app-nav__arrow {
    margin-left: 4px;
  }
  .app-nav__footer {
    display: block;
    margin-top: auto;
    padding: 20px 12px 0;
    border-top: 1px solid $color-border;
    font-size: 11px;
    line-height: 1.8;
    color: $color-text-secondary;
  }
  .app-nav__footer-mark {
    font-size: 17px;
    letter-spacing: 4px;
    color: $brand-color;
    margin-bottom: 6px;
  }
}
/* #endif */
</style>
