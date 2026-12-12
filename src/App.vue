<script>
import { runReminderCheck } from '@/utils/reminders'

let reminderTimer = null
function checkReminders() {
  try {
    runReminderCheck()
  } catch {}
}

function hideNativeTabBar() {
  uni.hideTabBar({ animation: false, fail() {} })
}

function bindH5ButtonKeys() {
  // #ifdef H5
  if (typeof window === 'undefined' || window.__claKeyBridge) return
  window.__claKeyBridge = true
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    const btn = e.target?.closest?.('uni-button')
    if (!btn || btn.hasAttribute('disabled')) return
    e.preventDefault()
    btn.click()
  })
  // #endif
}

export default {
  onLaunch() {
    hideNativeTabBar()
    bindH5ButtonKeys()
    checkReminders()
    if (!reminderTimer) reminderTimer = setInterval(checkReminders, 30000)
  },
  onShow() {
    hideNativeTabBar()
    checkReminders()
  }
}
</script>

<style lang="scss">
page {
  background: $color-bg-page;
  color: $color-text-primary;
  font-size: 28rpx;
  line-height: 1.6;
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
button {
  font: inherit;
}
button::after {
  border: 0;
}
.plain-button {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font-size: inherit;
  line-height: inherit;
  border-radius: 0;
  text-align: left;
}
.plain-button::after {
  border: none !important;
}
.page-heading {
  margin-bottom: 32rpx;
}
.page-heading__eyebrow {
  display: block;
  color: $brand-color;
  font-size: 22rpx;
  letter-spacing: 3rpx;
  font-weight: 700;
}
.page-heading__title {
  display: block;
  margin-top: 8rpx;
  font-size: 44rpx;
  line-height: 1.35;
  font-weight: 750;
  letter-spacing: -1rpx;
}
.page-heading__desc {
  display: block;
  margin-top: 10rpx;
  font-size: 26rpx;
  color: $color-text-regular;
}
/* #ifdef H5 */
html,
body,
uni-app,
uni-page,
uni-page-wrapper,
uni-page-body {
  min-height: 100%;
  background: #edf1f4;
}
html.campus-map-open,
html.campus-map-open body {
  overflow: hidden;
}
.uni-tabbar-bottom {
  display: none !important;
}
uni-page-wrapper {
  padding-bottom: 0 !important;
}
button,
[role='button'] {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
button:focus-visible,
a:focus-visible,
input:focus-visible,
textarea:focus-visible,
[tabindex]:focus-visible {
  outline: 3px solid #6d889e;
  outline-offset: 3px;
}
input,
textarea {
  caret-color: #4f6d85;
}
.page {
  max-width: 1120px;
  margin: 0 auto;
}
@media (min-width: 900px) {
  uni-page-body {
    margin-left: 216px;
    width: calc(100% - 216px);
  }
  .page {
    padding: 40px 40px 64px !important;
  }
  .page-heading {
    margin-bottom: 28px;
  }
  .page-heading__title {
    font-size: 30px;
  }
}
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
/* #endif */
</style>
