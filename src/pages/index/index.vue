<template>
  <view class="page home-page" :class="themeClass">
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
          @tap="switchAppTab('map')"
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
          @tap="switchAppTab('schedule', { action: 'schedule', date: nextSchedule.date })"
        >
          查看课表
        </button>
        <button
          class="plain-button next-class__btn"
          :disabled="!nextSchedule.place"
          @tap="showScheduleOnMap(nextSchedule)"
        >
          地图查看
        </button>
        <button
          class="plain-button next-class__btn is-primary"
          :disabled="!nextSchedule.place"
          @tap="switchAppTab('map', { action: 'route', place: nextSchedule.place })"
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
          @tap="switchAppTab('schedule', { action: 'schedule' })"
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
        @tap="switchAppTab(act.tab, { action: act.action })"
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
        @tap="switchAppTab('ledger')"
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
        @tap="switchAppTab('ledger')"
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
        @tap="switchAppTab('resume', { action: 'applications' })"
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
            @tap="switchAppTab('map')"
          >
            全部地点 →
          </button>
        </view>
        <view class="spot-list">
          <button
            v-for="spot in campusHotSpots"
            :key="spot.name"
            class="plain-button spot"
            @tap="switchAppTab('map', { action: 'places', keyword: spot.name })"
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
          @tap="switchAppTab('resume', { action: 'builder' })"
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
import { useAppSettings } from '@/composables/useAppSettings'
import { showScheduleOnMap, switchAppTab } from '@/utils/navigation'
import { STORAGE_KEYS, setStorage } from '@/utils/storage'
import { getHomeOverview } from '@/utils/homeOverview'
import { findPlaceById } from '@/utils/xmuMapData'
import { formatCountdown, formatDateWithWeekday } from '@/utils/xmuSchedule'
import {
  findNextOccurrence,
  kindMeta,
  loadScheduleEntries,
  loadScheduleSettings,
  loadScheduleShifts
} from '@/utils/schedule'

const { themeClass } = useAppSettings()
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
    tab: 'ledger',
    action: 'record',
    bg: '#dfe8ef',
    icon: ICONS.wallet
  },
  {
    label: '跨校区校车',
    desc: '查看官方班车信息',
    tab: 'map',
    action: 'shuttle',
    bg: '#dfece7',
    icon: ICONS.bus
  },
  {
    label: '简历美化',
    desc: '选模板，生成简历',
    tab: 'resume',
    action: 'builder',
    bg: '#e6e4f0',
    icon: ICONS.sparkle
  },
  {
    label: '新增投递',
    desc: '跟进求职新进展',
    tab: 'resume',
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
function toggleCampus() {
  const next = overview.value.campusKey === 'siming' ? 'xiangan' : 'siming'
  if (!setStorage(STORAGE_KEYS.MAP_CAMPUS, next))
    return uni.showToast({ title: '校区保存失败，请重试', icon: 'none' })
  overview.value = getHomeOverview()
}
</script>

<style lang="scss" scoped src="./index.scss"></style>
