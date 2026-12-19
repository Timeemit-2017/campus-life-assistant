// 快捷操作只在本次切页中有效，不写入持久化存储。
let pendingShortcut = null
let switching = false
const TAB_PAGES = new Set(['map', 'ledger', 'schedule', 'settings'])
const SUB_PAGES = { index: 'pages-sub/index/index', resume: 'pages-sub/resume/index' }

export function switchAppTab(tab, shortcut = null) {
  if (switching) return
  switching = true
  pendingShortcut = shortcut && { ...shortcut, tab }

  const options = {
    url: SUB_PAGES[tab] ? `/${SUB_PAGES[tab]}` : `/pages/${tab}/index`,
    fail() {
      pendingShortcut = null
      uni.showToast({ title: '页面打开失败，请重试', icon: 'none' })
    },
    complete() {
      switching = false
    }
  }
  if (TAB_PAGES.has(tab)) uni.switchTab(options)
  else uni.navigateTo(options)
}

// 同一门课可以有多个上课日期，调课后仍须定位到选中的那一次。
export function showScheduleOnMap({ id, date }) {
  switchAppTab('map', { action: 'nextclass', entryId: id, date })
}

export function consumeTabShortcut(tab) {
  if (pendingShortcut?.tab !== tab) return null
  const shortcut = pendingShortcut
  pendingShortcut = null
  return shortcut
}

export function scrollToResumeSection(selector, duration = 200) {
  // 小程序查询需要穿透简历子组件；网页端使用普通选择器。
  // #ifdef MP-WEIXIN
  selector = `.page >>> ${selector}`
  // #endif
  uni.pageScrollTo({ selector, duration })
}
