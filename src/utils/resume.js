import { resolveResumeTemplate, safeResumePhoto } from './resumeDocument.js'
import { STORAGE_KEYS, getStorage, setStorage } from './storage.js'

export const JOB_STATUSES = [
  { key: 'applied', label: '已投递', color: '#4f6d85', bg: '#dfe8ef' },
  { key: 'written', label: '笔试中', color: '#6c6887', bg: '#e6e4f0' },
  { key: 'interview', label: '面试中', color: '#8c6d53', bg: '#efe6dc' },
  { key: 'offer', label: '已拿Offer', color: '#567a6e', bg: '#dfece7' },
  { key: 'rejected', label: '已结束', color: '#7a868f', bg: '#e6eaee' }
]

const STRONG_VERBS = [
  '主导',
  '重构',
  '优化',
  '设计',
  '落地',
  '封装',
  '推进',
  '实现',
  '搭建',
  '提升'
]
const WEAK_VERBS = ['负责', '参与', '做过', '帮忙', '了解']
const CN_SKILLS = [
  '微信小程序',
  '性能优化',
  '组件封装',
  '跨端',
  '数据分析',
  '项目管理',
  '需求分析',
  '协作',
  '接口',
  '自动化',
  '测试'
]

export function summarizeJobApplications(jobs) {
  let activeCount = 0
  let offerCount = 0
  for (const job of jobs) {
    if (['applied', 'written', 'interview'].includes(job?.status)) activeCount += 1
    else if (job?.status === 'offer') offerCount += 1
  }
  return { activeCount, offerCount }
}

export const SAMPLE_RESUME = {
  fullName: '林同学',
  phone: '',
  email: 'lin@example.com',
  city: '厦门',
  education:
    '示例大学 · 计算机科学与技术 · 本科\n2023.09 — 2027.06（预计）\n主修课程：数据结构、数据库系统、软件工程',
  campusExperience:
    '2024.09 — 2025.06 · 校园技术社团 · 项目组成员\n组织 3 次前端学习交流，协助同学完成小程序入门项目。',
  awards: '大学英语六级（示例）\n校级程序设计竞赛二等奖（示例）',
  portfolio: '',
  photo: '',
  templateId: 'blue',
  targetRole: '前端开发实习生',
  summary: '熟悉 Vue3、uni-app、JavaScript/ES6、Git 团队协作与微信小程序开发',
  experience:
    '参与校园生活小助手小程序开发，负责记账与导航页面，完成本地存储封装并优化首屏加载速度 35%，主导 Git 工作流规范落地。',
  jdText:
    '熟悉 Vue3、uni-app 或微信小程序开发，掌握 Git 协作流程；具备组件封装、性能优化经验，有跨端项目或数据分析能力优先。'
}

export function createSampleJobs() {
  const now = Date.now()
  const dateAfter = (days) => {
    const date = new Date(now)
    date.setDate(date.getDate() + days)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }
  return [
    {
      id: `j1_${now}`,
      company: '示例科技 A',
      role: '前端开发实习生',
      channel: '内推',
      nextDate: dateAfter(3),
      status: 'interview',
      createdAt: now - 2
    },
    {
      id: `j2_${now}`,
      company: '示例科技 B',
      role: '客户端/跨端实习',
      channel: '校招官网',
      nextDate: dateAfter(5),
      status: 'written',
      createdAt: now - 1
    },
    {
      id: `j3_${now}`,
      company: '示例科技 C',
      role: '前端研发实习',
      channel: '招聘平台',
      nextDate: '',
      status: 'applied',
      createdAt: now
    }
  ]
}

export const RESUME_TEXT_FIELDS = [
  'fullName',
  'phone',
  'email',
  'city',
  'targetRole',
  'summary',
  'experience',
  'jdText',
  'education',
  'campusExperience',
  'awards',
  'portfolio'
]

export function normalizeResumeProfile(stored = {}) {
  const profile = Object.fromEntries(
    RESUME_TEXT_FIELDS.map((key) => [key, typeof stored?.[key] === 'string' ? stored[key] : ''])
  )
  profile.photo = safeResumePhoto(stored?.photo)
  profile.templateId = resolveResumeTemplate(stored?.templateId)
  return profile
}

export function hasResumeContent(profile) {
  return (
    RESUME_TEXT_FIELDS.some((key) => typeof profile?.[key] === 'string' && profile[key].trim()) ||
    Boolean(profile?.photo)
  )
}

export function loadResumeProfile() {
  return normalizeResumeProfile(getStorage(STORAGE_KEYS.RESUME_PROFILE, {}))
}

export function saveResumeProfile(profile) {
  return setStorage(STORAGE_KEYS.RESUME_PROFILE, normalizeResumeProfile(profile))
}

export function loadJobApplications() {
  const list = getStorage(STORAGE_KEYS.JOB_APPLICATIONS, [])
  return Array.isArray(list) ? list : []
}

export function saveJobApplications(list) {
  return setStorage(STORAGE_KEYS.JOB_APPLICATIONS, list)
}

function extractJdKeywords(jdText) {
  if (!jdText || !jdText.trim()) return []
  const enMatches = jdText.match(/[A-Za-z][A-Za-z0-9.+-]{1,18}/g) || []
  const enSet = new Map(enMatches.map((w) => [w.toLowerCase(), w]))
  const cnHits = CN_SKILLS.filter((k) => jdText.includes(k))
  return [...new Set([...enSet.values(), ...cnHits])].slice(0, 14)
}

export function diagnoseResume(profile) {
  const role = (profile.targetRole || '').trim()
  const summary = (profile.summary || '').trim()
  const exp = (profile.experience || '').trim()
  const fullText = `${role} ${summary} ${exp}`.toLowerCase()
  const suggestions = []
  let score = 40

  if (role) score += 10
  else suggestions.push('建议明确填写「目标岗位」，便于聚焦技能关键词。')

  if (summary.length >= 15) score += 10
  else suggestions.push('「核心技能」偏少，建议补充 4~6 项与岗位直接相关的技术或工具。')

  if (exp.length >= 50) score += 10
  else suggestions.push('项目/实习经历描述偏短，建议按「背景-行动-结果(STAR)」展开至 80 字以上。')

  const hasMetrics = /(\d+%|\d+倍|\d+ms|\d+秒|\d+万|\d+人|\d+篇)/.test(exp)
  if (hasMetrics) score += 15
  else suggestions.push('经历缺少量化结果：补充可以核实的指标，例如性能提升、服务人数或工作产出。')

  const hasStrongVerb = STRONG_VERBS.some((v) => exp.includes(v))
  const hasWeakVerb = WEAK_VERBS.some((v) => exp.includes(v))
  if (hasStrongVerb) score += 15
  else if (hasWeakVerb)
    suggestions.push('具体描述你承担的工作，如“设计并实现…”或“优化…”，用词应符合实际贡献。')
  else suggestions.push('建议每条经历以强动词开头（如“设计并实现…”、“主导优化…”）。')

  const jdKeywords = extractJdKeywords(profile.jdText)
  const matched = []
  const missing = []
  for (const kw of jdKeywords) {
    if (fullText.includes(kw.toLowerCase())) matched.push(kw)
    else missing.push(kw)
  }

  if (jdKeywords.length > 0 && missing.length > 0) {
    suggestions.push(
      `JD 中尚未体现的技能：${missing.slice(0, 5).join('、')}。如有相关经验，可补充具体事例。`
    )
  }

  const finalScore = Math.min(100, score)
  const level = finalScore >= 85 ? '结构较完整' : finalScore >= 65 ? '建议微调' : '待完善'
  const dims = [
    { label: '岗位定位', ok: Boolean(role) && summary.length >= 15 },
    { label: '量化指标', ok: hasMetrics },
    { label: '强行动词', ok: hasStrongVerb },
    { label: 'JD匹配', ok: jdKeywords.length > 0 && missing.length === 0 }
  ]

  return { score: finalScore, level, dims, suggestions, matched, missing }
}
