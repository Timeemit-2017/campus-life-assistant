<template>
  <view class="page home-page">
    <view class="home-top">
      <view>
        <text class="home-top__brand">校园生活助手</text>
        <text class="home-top__date">{{ todayText }}</text>
      </view>
      <button
        class="plain-button campus-switch"
        @tap="toggleCampus"
      >
        <view class="campus-switch__dot" />
        {{ overview.campusLabel }}
        <text class="campus-switch__arrow">⇄</text>
      </button>
    </view>
    <view class="welcome">
      <view class="welcome__copy">
        <text class="welcome__eyebrow">XIAMEN UNIVERSITY</text>
        <text class="welcome__title">
          校园生活，
          <text class="welcome__line">从容一点。</text>
        </text>
        <text class="welcome__desc">
          双校区导览、日常记账与求职简历，
          <text class="welcome__line">一站式打理校园日常。</text>
        </text>
        <button
          class="plain-button welcome__button"
          @tap="goTab('/pages/map/index')"
        >
          打开地图
          <text>↗</text>
        </button>
      </view>
      <image
        class="welcome__art"
        src="/static/campus-scene.svg"
        mode="aspectFit"
      />
      <text class="welcome__caption">思明 · 翔安</text>
    </view>

    <view
      v-if="nextSchedule"
      class="next-class"
    >
      <view class="next-class__head">
        <text class="next-class__eyebrow">NEXT UP · {{ kindMeta(nextSchedule.kind).label }}</text>
        <text class="next-class__status">{{ nextScheduleStatusText }}</text>
      </view>
      <text class="next-class__title">{{ nextSchedule.title }}</text>
      <text class="next-class__meta">
        {{ formatDateWithWeekday(nextSchedule.date) }} · {{ nextSchedule.timeText }}
      </text>
      <text class="next-class__meta">
        {{ nextSchedule.locationText || nextSchedule.place?.name || '未定位地点' }}
      </text>
      <view class="next-class__actions">
        <button
          class="plain-button next-class__btn"
          @tap="openSchedulePage(nextSchedule)"
        >
          查看课表
        </button>
        <button
          class="plain-button next-class__btn"
          :disabled="!nextSchedule.place"
          @tap="openSchedulePage(nextSchedule, true)"
        >
          地图查看
        </button>
        <button
          class="plain-button next-class__btn is-primary"
          :disabled="!nextSchedule.place"
          @tap="navigateNext"
        >
          去这里
        </button>
      </view>
    </view>
    <view
      v-else
      class="next-class is-empty"
    >
      <view class="next-class__head">
        <text class="next-class__eyebrow">NEXT UP</text>
      </view>
      <text class="next-class__title">还没有课程安排</text>
      <text class="next-class__meta">
        添加课表后，首页会显示下一节课，并可直接导航到教学楼。
      </text>
      <view class="next-class__actions">
        <button
          class="plain-button next-class__btn is-primary"
          @tap="openSchedulePage(null)"
        >
          去添加课表
        </button>
      </view>
    </view>

    <view class="section-head"><text class="section-head__title">常用工具</text></view>
    <view class="quick-grid">
      <button
        v-for="act in quickActions"
        :key="act.action"
        class="plain-button quick-item"
        @tap="runQuick(act)"
      >
        <view
          class="quick-item__box"
          :style="{ background: act.bg }"
        >
          <image
            :src="act.icon"
            mode="aspectFit"
          />
        </view>
        <view class="quick-item__text">
          <text class="quick-item__label">{{ act.label }}</text>
          <text class="quick-item__desc">{{ act.desc }}</text>
        </view>
        <text class="quick-item__arrow">↗</text>
      </button>
    </view>

    <view class="section-head">
      <text class="section-head__title">本月概览</text>
      <text class="section-head__sub">{{ monthLabel }}</text>
    </view>
    <view class="overview-grid">
      <button
        class="plain-button overview-card"
        @tap="goTab('/pages/ledger/index')"
      >
        <view class="card-top">
          <text>本月支出</text>
          <image
            :src="ICONS.wallet"
            mode="aspectFit"
          />
        </view>
        <text class="overview-card__amount">
          <text class="currency">¥</text>
          {{ overview.monthExpense }}
        </text>
        <view class="budget-track">
          <view
            :style="{ width: Math.min(100, overview.budgetPercent) + '%' }"
            :class="{ 'is-over': overview.budgetPercent > 100 }"
          />
        </view>
        <view class="overview-card__foot">
          <text>预算已用 {{ overview.budgetPercent }}%</text>
          <text>查看账本 →</text>
        </view>
      </button>
      <button
        class="plain-button overview-card"
        @tap="goTab('/pages/ledger/index')"
      >
        <view class="card-top">
          <text>本月结余</text>
          <view class="card-top__symbol">↗</view>
        </view>
        <text class="overview-card__amount">
          <text class="currency">¥</text>
          {{ overview.monthBalance }}
        </text>
        <text class="overview-card__hint">当月结余 = 收入 − 支出</text>
        <view class="overview-card__foot">
          <text>本月收入 − 本月支出</text>
          <text>收支明细 →</text>
        </view>
      </button>
      <button
        class="plain-button overview-card"
        @tap="runQuick({ action: 'applications', url: '/pages/resume/index' })"
      >
        <view class="card-top">
          <text>求职进行中</text>
          <image
            :src="ICONS.send"
            mode="aspectFit"
          />
        </view>
        <text class="overview-card__amount">
          {{ overview.activeJobs }}
          <text class="unit">项投递</text>
        </text>
        <text class="overview-card__hint">
          {{
            overview.offerJobs ? '已收获 ' + overview.offerJobs + ' 份 Offer' : '记录投递状态与进度'
          }}
        </text>
        <view class="overview-card__foot">
          <text>
            {{
              overview.resumeScore === null
                ? '简历待完善'
                : '简历评分 ' + overview.resumeScore + ' 分'
            }}
          </text>
          <text>投递看板 →</text>
        </view>
      </button>
    </view>

    <view class="discover-grid">
      <view class="discover-card">
        <view class="section-head">
          <view>
            <text class="eyebrow">CAMPUS MAP</text>
            <text class="section-head__title">常去地点</text>
          </view>
          <button
            class="plain-button text-link"
            @tap="goTab('/pages/map/index')"
          >
            全部地点 →
          </button>
        </view>
        <view class="spot-list">
          <button
            v-for="spot in campusHotSpots"
            :key="spot.name"
            class="plain-button spot"
            @tap="openSpot(spot.name)"
          >
            <view class="spot__icon">
              <image
                :src="ICONS.location"
                mode="aspectFit"
              />
            </view>
            <view class="spot__body">
              <text class="spot__name">{{ spot.name }}</text>
              <text class="spot__desc">{{ spot.desc }}</text>
            </view>
            <text class="spot__arrow">↗</text>
          </button>
        </view>
      </view>
      <view class="resume-card">
        <view class="resume-card__top">
          <text class="eyebrow">RESUME & JOBS</text>
          <image
            :src="ICONS.sparkle"
            mode="aspectFit"
          />
        </view>
        <text class="resume-card__title">
          简历与投递
          <text class="welcome__line">统一整理</text>
        </text>
        <text class="resume-card__desc">
          提供三套 A4 简历模板与 PDF 导出，
          <text class="welcome__line">并追踪每一次投递进展。</text>
        </text>
        <button
          class="plain-button resume-card__button"
          @tap="runQuick(quickActions[2])"
        >
          编辑简历
          <text>→</text>
        </button>
      </view>
    </view>
    <AppTabBar current="index" />
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import AppTabBar from '@/components/AppTabBar.vue'
import { ICONS } from '@/utils/icons'
import { STORAGE_KEYS, setStorage, removeStorage } from '@/utils/storage'
import { getHomeOverview } from '@/utils/homeOverview'
import { findPlaceById } from '@/utils/xmuMapData'
import { openPlaceNavigation } from '@/utils/map'
import { formatCountdown, formatDateWithWeekday } from '@/utils/xmuSchedule'
import {
  findNextOccurrence,
  kindMeta,
  loadScheduleEntries,
  loadScheduleSettings,
  loadScheduleShifts
} from '@/utils/schedule'

const overview = ref(getHomeOverview())
const nextSchedule = ref(null)
const now = ref(new Date())
const weekNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const todayText = computed(
  () =>
    `${now.value.getFullYear()}年${now.value.getMonth() + 1}月${now.value.getDate()}日 · ${weekNames[now.value.getDay()]}`
)
const monthLabel = computed(() => `${now.value.getMonth() + 1}月汇总`)
const quickActions = [
  {
    label: '记一笔',
    desc: '记录今天的收支',
    url: '/pages/ledger/index',
    action: 'record',
    bg: '#dfe8ef',
    icon: ICONS.wallet
  },
  {
    label: '跨校区校车',
    desc: '查看官方班车信息',
    url: '/pages/map/index',
    action: 'shuttle',
    bg: '#dfece7',
    icon: ICONS.bus
  },
  {
    label: '简历美化',
    desc: '选模板，生成简历',
    url: '/pages/resume/index',
    action: 'builder',
    bg: '#e6e4f0',
    icon: ICONS.sparkle
  },
  {
    label: '新增投递',
    desc: '跟进求职新进展',
    url: '/pages/resume/index',
    action: 'tracker',
    bg: '#efe6dc',
    icon: ICONS.send
  }
]
const campusHotSpots = computed(() =>
  overview.value.campusKey === 'xiangan'
    ? [
        { name: '德旺图书馆', desc: '自习与馆藏检索' },
        { name: '坤銮楼', desc: '主要公共教学楼' },
        { name: '竞丰餐厅', desc: '学生食堂餐饮区' }
      ]
    : [
        { name: '芙蓉湖', desc: '校园中心地标' },
        { name: '思明校区图书馆', desc: '主馆阅览与自习' },
        { name: '芙蓉餐厅', desc: '校内日常就餐' }
      ]
)
const nextScheduleStatusText = computed(() => {
  const item = nextSchedule.value
  if (!item) return ''
  const status = item.status
  if (status?.state === 'ongoing') return `进行中 · 还剩 ${status.minutesLeft} 分钟`
  if (status?.state === 'upcoming') return `将在 ${formatCountdown(status.minutesUntil)}开始`
  return ''
})
onShow(() => {
  overview.value = getHomeOverview()
  now.value = new Date()
  refreshNextSchedule()
})
function refreshNextSchedule() {
  const item = findNextOccurrence(loadScheduleEntries(), loadScheduleSettings(), new Date(), 14, loadScheduleShifts())
  nextSchedule.value = item
    ? { ...item, place: item.placeId ? findPlaceById(item.placeId) : null }
    : null
}
function openSchedulePage(item, toMap = false) {
  if (toMap && item?.place) {
    if (item.place.campus) setStorage(STORAGE_KEYS.MAP_CAMPUS, item.place.campus)
    const saved =
      setStorage(STORAGE_KEYS.QUICK_ACTION, 'nextclass') &&
      setStorage(STORAGE_KEYS.SCHEDULE_FOCUS, item.id)
    if (!saved) {
      uni.showToast({ title: '打开地图失败，请重试', icon: 'none' })
      return
    }
    uni.switchTab({
      url: '/pages/map/index',
      fail: () => uni.showToast({ title: '页面打开失败，请重试', icon: 'none' })
    })
    return
  }
  if (!setStorage(STORAGE_KEYS.QUICK_ACTION, 'schedule')) {
    uni.showToast({ title: '打开日程失败，请重试', icon: 'none' })
    return
  }
  uni.switchTab({
    url: '/pages/schedule/index',
    fail: () => uni.showToast({ title: '页面打开失败，请重试', icon: 'none' })
  })
}
function navigateNext() {
  if (nextSchedule.value?.place) openPlaceNavigation(nextSchedule.value.place)
  else openSchedulePage(null)
}
function toggleCampus() {
  const next = overview.value.campusKey === 'siming' ? 'xiangan' : 'siming'
  if (!setStorage(STORAGE_KEYS.MAP_CAMPUS, next))
    return uni.showToast({ title: '校区保存失败，请重试', icon: 'none' })
  overview.value = getHomeOverview()
}
function runQuick(act) {
  if (!setStorage(STORAGE_KEYS.QUICK_ACTION, act.action))
    return uni.showToast({ title: '快捷操作打开失败，请重试', icon: 'none' })
  goTab(act.url)
}
function openSpot(name) {
  if (!setStorage(STORAGE_KEYS.MAP_SEARCH, name))
    return uni.showToast({ title: '地点打开失败，请重试', icon: 'none' })
  runQuick({ action: 'places', url: '/pages/map/index' })
}
function goTab(url) {
  uni.switchTab({
    url,
    fail: () => {
      removeStorage(STORAGE_KEYS.QUICK_ACTION)
      uni.showToast({ title: '页面打开失败，请重试', icon: 'none' })
    }
  })
}
</script>

<style lang="scss" scoped src="./index.scss"></style>
