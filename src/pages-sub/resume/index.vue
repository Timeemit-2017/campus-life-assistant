<template>
  <view class="page" :class="themeClass">
    <view class="page-heading">
      <text class="page-heading__eyebrow">RESUME & JOBS</text>
      <text class="page-heading__title">简历与投递</text>
      <text class="page-heading__desc">编辑个人简历，并跟踪求职投递状态。</text>
    </view>
    <view class="mode-tabs">
      <button
        class="mode-tabs__item"
        :class="{ 'is-active': activeTab === 'builder' }"
        @tap="activeTab = 'builder'"
      >
        简历美化
      </button>
      <button
        class="mode-tabs__item"
        :class="{ 'is-active': activeTab === 'optimize' }"
        @tap="activeTab = 'optimize'"
      >
        内容诊断
      </button>
      <button
        class="mode-tabs__item"
        :class="{ 'is-active': activeTab === 'tracker' }"
        @tap="activeTab = 'tracker'"
      >
        投递追踪
        <text v-if="jobs.length">{{ jobs.length }}</text>
      </button>
    </view>

    <ResumeBuilder
      v-if="activeTab === 'builder'"
      :profile="profile"
      :save-state="saveState"
      :save-label="saveLabel"
      @change="applyProfilePatch"
      @retry="persistProfile"
      @sample="fillSample"
      @diagnose="activeTab = 'optimize'"
    />

    <ResumeDiagnosis
      v-if="activeTab === 'optimize'"
      :profile="profile"
      :has-profile="hasProfile"
      :save-state="saveState"
      :save-label="saveLabel"
      @change="applyProfilePatch"
      @sample="fillSample"
      @save="saveAndDiagnose"
    />
    <JobTracker
      v-if="activeTab === 'tracker'"
      v-model:job-filter="jobFilter"
      :jobs="jobs"
      :filtered-jobs="filteredJobs"
      :job-form="jobForm"
      :active-count="activeCount"
      :offer-count="offerCount"
      :company-focus="companyFocus"
      :today="today"
      @form-change="updateJobForm"
      @add="addJob"
      @sample="fillSampleJobs"
      @status-change="changeStatus"
      @date-change="updateJobDate"
      @delete="deleteJob"
    />
    <AppTabBar
      current="resume"
      :badge-count="activeCount"
    />
  </view>
</template>
<script setup>
import { nextTick, ref } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import AppTabBar from '@/components/AppTabBar.vue'
import ResumeBuilder from '@/components/ResumeBuilder.vue'
import ResumeDiagnosis from '@/components/resume/ResumeDiagnosis.vue'
import JobTracker from '@/components/resume/JobTracker.vue'
import { useResumeDraft } from '@/composables/useResumeDraft'
import { useJobApplications } from '@/composables/useJobApplications'
import { useAppSettings } from '@/composables/useAppSettings'
import { consumeTabShortcut, scrollToResumeSection } from '@/utils/navigation'
import { getTodayStr } from '@/utils/ledger'

const { themeClass } = useAppSettings()
const activeTab = ref('builder')
const companyFocus = ref(false)
const today = ref(getTodayStr())
const {
  profile,
  saveState,
  saveLabel,
  hasProfile,
  applyProfilePatch,
  persistProfile,
  fillSample,
  saveAndDiagnose
} = useResumeDraft()
const {
  jobs,
  jobFilter,
  jobForm,
  activeCount,
  offerCount,
  filteredJobs,
  reloadJobs,
  updateJobForm,
  fillSampleJobs,
  addJob,
  changeStatus,
  updateJobDate,
  deleteJob
} = useJobApplications()
const shortcutSections = {
  builder: { tab: 'builder', selector: '#resume-builder' },
  tracker: { tab: 'tracker', selector: '#job-form' },
  applications: { tab: 'tracker', selector: '#applications' }
}

onShow(async () => {
  today.value = getTodayStr()
  reloadJobs()
  const action = consumeTabShortcut('resume')?.action
  const section = shortcutSections[action]
  if (!section) return

  // 先完成缓存页面的激活，再切换表单，避免旧输入框的激活钩子访问已卸载节点。
  await nextTick()
  activeTab.value = section.tab
  if (action === 'applications') jobFilter.value = 'all'
  companyFocus.value = false
  await nextTick()
  scrollToResumeSection(section.selector)
  companyFocus.value = action === 'tracker'
})
onHide(() => {
  companyFocus.value = false
  if (saveState.value !== 'saved') persistProfile()
})
</script>
<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding: calc(32rpx + var(--status-bar-height, 0px)) 32rpx
    calc(160rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.mode-tabs {
  display: flex;
  gap: $space-sm;
  margin-bottom: $space-base;
  &__item {
    flex: 1;
    margin: 0;
    text-align: center;
    padding: 14rpx 0;
    border-radius: 999rpx;
    background: $color-bg-card;
    border: 2rpx solid $color-border;
    color: $color-text-regular;
    font-size: inherit;
    font-weight: 700;
    line-height: 1.5;
    &::after {
      border: 0;
    }
    &.is-active {
      background: $brand-color;
      border-color: $brand-color;
      color: #fff;
    }
  }
}
</style>
