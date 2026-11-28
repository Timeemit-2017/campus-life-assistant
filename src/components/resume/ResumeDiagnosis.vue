<template>
  <view class="resume-grid">
    <view class="ring-card">
      <view
        class="score-ring"
        :style="{ backgroundImage: ringBg }"
      >
        <view class="score-ring__inner">
          <text class="score-ring__num">{{ hasProfile ? diagnosis.score : '—' }}</text>
          <text
            v-if="hasProfile"
            class="score-ring__unit"
          >
            分
          </text>
        </view>
      </view>
      <view class="ring-card__body">
        <view class="ring-card__head">
          <text class="ring-card__level">
            {{ hasProfile ? diagnosis.level : '从你的经历开始' }}
          </text>
          <button
            class="ring-card__btn"
            @tap="emit('sample')"
          >
            填入示例
          </button>
        </view>
        <text class="score-caption">内容结构评分 · 根据填写内容实时更新</text>
        <view class="dim-list">
          <text
            v-for="d in diagnosis.dims"
            :key="d.label"
            class="dim-chip"
            :class="{ 'is-ok': d.ok }"
          >
            {{ d.ok ? '✓' : '·' }} {{ d.label }}
          </text>
        </view>
      </view>
    </view>

    <view
      id="resume-form"
      class="card profile-card"
    >
      <view class="form-heading">
        <text class="card-title">我的简历</text>
        <text
          class="save-status"
          :class="{ 'is-error': saveState === 'failed' }"
        >
          {{ saveLabel }}
        </text>
      </view>
      <text class="label">目标岗位</text>
      <input
        :value="profile.targetRole"
        @input="emit('change', { targetRole: $event.detail.value })"
        class="input"
        maxlength="80"
        aria-label="目标岗位"
        placeholder="如：前端开发实习生 / 产品经理"
      />

      <text class="label">核心技能与优势</text>
      <textarea
        :value="profile.summary"
        @input="emit('change', { summary: $event.detail.value })"
        class="textarea"
        maxlength="1500"
        aria-label="核心技能与优势"
        placeholder="如：Vue3、uni-app、Python、数据分析"
      />

      <text class="label">项目 / 实习经历（建议含数据指标）</text>
      <textarea
        :value="profile.experience"
        @input="emit('change', { experience: $event.detail.value })"
        class="textarea"
        maxlength="8000"
        aria-label="项目或实习经历"
        placeholder="描述背景、你的行动与实际成果，尽量用具体事例和数据说明。"
      />

      <text class="label">目标岗位 JD（可选，用于关键词匹配）</text>
      <textarea
        :value="profile.jdText"
        @input="emit('change', { jdText: $event.detail.value })"
        class="textarea"
        maxlength="2000"
        aria-label="目标岗位招聘要求"
        placeholder="粘贴招聘要求，对比已体现与待补充的关键词"
      />

      <button
        class="primary-btn"
        @tap="emit('save')"
      >
        保存并查看建议
      </button>
    </view>

    <view
      v-if="diagnosis.matched.length || diagnosis.missing.length"
      class="card keywords-card"
    >
      <text class="card-title">JD 关键词匹配结果</text>
      <view class="kw-list">
        <text
          v-for="k in diagnosis.matched"
          :key="'m_' + k"
          class="kw-tag is-hit"
        >
          ✓ {{ k }}
        </text>
        <text
          v-for="k in diagnosis.missing"
          :key="'x_' + k"
          class="kw-tag is-miss"
        >
          缺 {{ k }}
        </text>
      </view>
    </view>

    <view
      id="resume-suggestions"
      class="card suggestions-card"
    >
      <text class="card-title">优化建议（{{ diagnosis.suggestions.length }}）</text>
      <view
        v-if="!diagnosis.suggestions.length"
        class="tip-ok"
      >
        结构、行动与成果描述较完整。投递前，再检查岗位要求和联系方式。
      </view>
      <text
        v-for="(tip, idx) in diagnosis.suggestions"
        :key="idx"
        class="tip-item"
      >
        {{ idx + 1 }}. {{ tip }}
      </text>
    </view>
  </view>
</template>
<script setup>
import { computed } from 'vue'
import { diagnoseResume } from '@/utils/resume'
const props = defineProps({
  profile: { type: Object, required: true },
  hasProfile: Boolean,
  saveState: String,
  saveLabel: String
})
const emit = defineEmits(['change', 'sample', 'save'])
const diagnosis = computed(() => diagnoseResume(props.profile))
const ringBg = computed(
  () =>
    `conic-gradient(#d5e3ef ${props.hasProfile ? diagnosis.value.score : 0}%, rgba(255, 255, 255, 0.2) 0)`
)
</script>
<style lang="scss" scoped src="./ResumeDiagnosis.scss"></style>
