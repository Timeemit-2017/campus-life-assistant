<template>
  <view class="tracker-grid">
    <view class="funnel-card">
      <view class="funnel-item">
        <text class="funnel-item__val">{{ jobs.length }}</text>
        <text class="funnel-item__label">总投递</text>
      </view>
      <view class="funnel-item">
        <text class="funnel-item__val">{{ activeCount }}</text>
        <text class="funnel-item__label">跟进中</text>
      </view>
      <view class="funnel-item">
        <text class="funnel-item__val">{{ offerCount }}</text>
        <text class="funnel-item__label">已拿Offer</text>
      </view>
    </view>

    <view
      id="job-form"
      class="card job-form-card"
    >
      <text class="card-title">新增投递记录</text>
      <view class="form-row">
        <input
          :value="jobForm.company"
          @input="emit('form-change', { company: $event.detail.value })"
          class="input"
          :focus="companyFocus"
          maxlength="80"
          aria-label="公司名称"
          placeholder="公司名称"
        />
        <input
          :value="jobForm.role"
          @input="emit('form-change', { role: $event.detail.value })"
          class="input"
          maxlength="80"
          aria-label="投递岗位"
          placeholder="投递岗位"
        />
      </view>
      <view class="form-row">
        <input
          :value="jobForm.channel"
          @input="emit('form-change', { channel: $event.detail.value })"
          class="input"
          maxlength="60"
          aria-label="投递渠道"
          placeholder="渠道（可选）"
        />
        <picker
          mode="date"
          :value="jobForm.nextDate"
          @change="emit('form-change', { nextDate: $event.detail.value })"
        >
          <view class="date-btn">{{ jobForm.nextDate || '跟进日期（可选）' }}</view>
        </picker>
      </view>
      <button
        v-if="jobForm.nextDate"
        class="clear-date"
        @tap="emit('form-change', { nextDate: '' })"
      >
        清除跟进日期
      </button>
      <button
        class="primary-btn"
        @tap="emit('add')"
      >
        添加投递
      </button>
    </view>

    <view
      id="applications"
      class="card jobs-card"
    >
      <text class="card-title">投递记录 · {{ filteredJobs.length }}</text>
      <scroll-view
        scroll-x
        class="status-scroll"
      >
        <view class="status-row">
          <button
            class="status-pill"
            :class="{ 'is-active': jobFilter === 'all' }"
            @tap="emit('update:jobFilter', 'all')"
          >
            全部
          </button>
          <button
            v-for="s in JOB_STATUSES"
            :key="s.key"
            class="status-pill"
            :class="{ 'is-active': jobFilter === s.key }"
            @tap="emit('update:jobFilter', s.key)"
          >
            {{ s.label }}
          </button>
        </view>
      </scroll-view>

      <view
        v-if="!filteredJobs.length"
        class="empty-box"
      >
        <text class="empty-box__txt">
          {{ jobs.length ? '当前状态下没有记录' : '暂无投递记录' }}
        </text>
        <text class="empty-box__desc">
          {{ jobs.length ? '切换状态，查看其他投递进展。' : '添加公司和岗位，随时更新投递进展。' }}
        </text>
        <button
          v-if="!jobs.length"
          class="empty-box__btn"
          @tap="emit('sample')"
        >
          体验示例投递
        </button>
        <button
          v-else
          class="empty-box__btn"
          @tap="emit('update:jobFilter', 'all')"
        >
          查看全部
        </button>
      </view>
      <view
        v-for="job in filteredJobs"
        :key="job.id"
        class="job-item"
      >
        <view class="job-item__head">
          <view class="job-item__left">
            <view
              class="job-avatar"
              :style="{
                backgroundColor: statusInfo(job.status).bg,
                color: statusInfo(job.status).color
              }"
            >
              <text>{{ job.company.slice(0, 1) }}</text>
            </view>
            <view class="job-item__text">
              <text class="job-item__company">{{ job.company }}</text>
              <text class="job-item__role">{{ job.role }}</text>
            </view>
          </view>
          <picker
            :range="JOB_STATUSES"
            range-key="label"
            :value="statusIndex(job.status)"
            @change="selectStatus(job, $event)"
          >
            <view
              class="job-item__badge"
              :style="{
                backgroundColor: statusInfo(job.status).bg,
                color: statusInfo(job.status).color
              }"
            >
              {{ statusInfo(job.status).label }} ⌄
            </view>
          </picker>
        </view>
        <view class="job-item__foot">
          <view class="job-item__meta">
            <text>{{ job.channel || '未填写渠道' }}</text>
            <picker
              mode="date"
              :value="job.nextDate || today"
              @change="emit('date-change', job, $event.detail.value)"
            >
              <text class="job-date">
                {{ job.nextDate ? '跟进 ' + job.nextDate : '设置跟进日期' }}
              </text>
            </picker>
            <button
              v-if="job.nextDate"
              class="clear-date"
              @tap="emit('date-change', job, '')"
            >
              清除日期
            </button>
          </view>
          <button
            class="job-item__del"
            @tap="emit('delete', job)"
          >
            删除
          </button>
        </view>
      </view>
    </view>
  </view>
</template>
<script setup>
import { JOB_STATUSES } from '@/utils/resume'
defineProps({
  jobs: { type: Array, required: true },
  filteredJobs: { type: Array, required: true },
  jobForm: { type: Object, required: true },
  jobFilter: String,
  activeCount: Number,
  offerCount: Number,
  companyFocus: Boolean,
  today: String
})
const emit = defineEmits([
  'update:jobFilter',
  'form-change',
  'add',
  'sample',
  'status-change',
  'date-change',
  'delete'
])
function statusInfo(key) {
  return JOB_STATUSES.find((s) => s.key === key) || JOB_STATUSES[0]
}
function statusIndex(key) {
  return Math.max(
    0,
    JOB_STATUSES.findIndex((s) => s.key === key)
  )
}
function selectStatus(job, event) {
  const status = JOB_STATUSES[Number(event.detail.value)]
  if (status) emit('status-change', job, status.key)
}
</script>
<style lang="scss" scoped src="./JobTracker.scss"></style>
