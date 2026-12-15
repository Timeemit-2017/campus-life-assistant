import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { scrollToResumeSection } from '@/utils/navigation'
import {
  SAMPLE_RESUME,
  hasResumeContent,
  loadResumeProfile,
  saveResumeProfile
} from '@/utils/resume'

export function useResumeDraft() {
  const profile = reactive(loadResumeProfile())
  const saveState = ref('saved')
  const hasProfile = computed(() => hasResumeContent(profile))
  const saveLabel = computed(
    () =>
      ({
        saved: hasProfile.value ? '已自动保存' : '输入后自动保存',
        pending: '保存中…',
        failed: '未保存，请重试'
      })[saveState.value]
  )
  let saveTimer

  watch(profile, () => {
    saveState.value = 'pending'
    clearTimeout(saveTimer)
    saveTimer = setTimeout(persistProfile, 500)
  })

  onBeforeUnmount(() => {
    if (saveState.value === 'pending') persistProfile()
    clearTimeout(saveTimer)
  })

  function applyProfilePatch(patch) {
    Object.assign(profile, patch)
  }
  function persistProfile() {
    clearTimeout(saveTimer)
    const saved = saveResumeProfile({ ...profile })
    saveState.value = saved ? 'saved' : 'failed'
    return saved
  }
  function fillSample() {
    const apply = () => {
      Object.assign(profile, SAMPLE_RESUME, { templateId: profile.templateId })
      nextTick(() => {
        if (persistProfile()) uni.showToast({ title: '已填入示例，可继续编辑', icon: 'none' })
      })
    }
    if (!hasProfile.value) return apply()
    uni.showModal({
      title: '用示例替换当前内容？',
      content: '当前填写的简历会被示例覆盖。',
      confirmText: '替换',
      success: (res) => {
        if (res.confirm) apply()
      }
    })
  }
  function saveAndDiagnose() {
    if (!persistProfile()) {
      uni.showToast({ title: '保存失败，请检查设备存储后重试', icon: 'none' })
      return
    }
    uni.showToast({ title: '简历已保存', icon: 'success' })
    scrollToResumeSection('#resume-suggestions', 250)
  }

  return {
    profile,
    saveState,
    saveLabel,
    hasProfile,
    applyProfilePatch,
    persistProfile,
    fillSample,
    saveAndDiagnose
  }
}
