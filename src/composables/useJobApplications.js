import { computed, reactive, ref } from 'vue'
import { isValidDate } from '@/utils/ledger'
import {
  JOB_STATUSES,
  createSampleJobs,
  loadJobApplications,
  saveJobApplications,
  summarizeJobApplications
} from '@/utils/resume'

export function useJobApplications() {
  const jobs = ref(loadJobApplications())
  const jobFilter = ref('all')
  const jobForm = reactive({ company: '', role: '', channel: '', nextDate: '' })
  const summary = computed(() => summarizeJobApplications(jobs.value))
  const activeCount = computed(() => summary.value.activeCount)
  const offerCount = computed(() => summary.value.offerCount)
  const filteredJobs = computed(() =>
    jobFilter.value === 'all'
      ? jobs.value
      : jobs.value.filter((job) => job.status === jobFilter.value)
  )

  function reloadJobs() {
    jobs.value = loadJobApplications()
  }
  function updateJobForm(patch) {
    Object.assign(jobForm, patch)
  }
  function fillSampleJobs() {
    if (jobs.value.length || !persistJobs(createSampleJobs())) return
    jobFilter.value = 'all'
    uni.showToast({ title: '已填入示例投递', icon: 'success' })
  }

  function addJob() {
    if (!jobForm.company.trim() || !jobForm.role.trim()) {
      uni.showToast({ title: '请填写公司和岗位', icon: 'none' })
      return
    }
    if (jobForm.nextDate && !isValidDate(jobForm.nextDate)) {
      uni.showToast({ title: '请选择有效的跟进日期', icon: 'none' })
      return
    }
    const next = [
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        company: jobForm.company.trim(),
        role: jobForm.role.trim(),
        channel: jobForm.channel.trim(),
        nextDate: jobForm.nextDate,
        status: 'applied',
        createdAt: Date.now()
      },
      ...jobs.value
    ]
    if (!persistJobs(next)) return
    jobFilter.value = 'all'
    jobForm.company = ''
    jobForm.role = ''
    jobForm.channel = ''
    jobForm.nextDate = ''
    uni.showToast({ title: '已添加投递', icon: 'success' })
  }

  function changeStatus(job, status) {
    if (JOB_STATUSES.some((item) => item.key === status) && status !== job.status) {
      persistJobs(jobs.value.map((j) => (j.id === job.id ? { ...j, status } : j)))
    }
  }

  function updateJobDate(job, nextDate) {
    if (nextDate !== '' && !isValidDate(nextDate)) return
    persistJobs(jobs.value.map((j) => (j.id === job.id ? { ...j, nextDate } : j)))
  }

  function persistJobs(next) {
    if (!saveJobApplications(next)) {
      uni.showToast({ title: '保存失败，请检查设备存储后重试', icon: 'none' })
      return false
    }
    jobs.value = next
    return true
  }

  function deleteJob(job) {
    uni.showModal({
      title: '删除记录',
      content: `确定删除「${job.company} · ${job.role}」？`,
      success: (res) => {
        if (!res.confirm) return
        if (persistJobs(jobs.value.filter((j) => j.id !== job.id))) {
          uni.showToast({ title: '投递记录已删除', icon: 'success' })
        }
      }
    })
  }

  return {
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
  }
}
