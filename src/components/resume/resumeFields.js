export const basicFields = [
  { key: 'fullName', label: '姓名', max: 40, placeholder: '你的姓名' },
  { key: 'targetRole', label: '求职意向', max: 80, placeholder: '如：前端开发实习生' },
  { key: 'phone', label: '电话', max: 40, placeholder: '方便联系的号码' },
  { key: 'email', label: '邮箱', max: 100, placeholder: 'name@example.com' },
  { key: 'city', label: '所在城市', max: 60, placeholder: '如：厦门' },
  {
    key: 'portfolio',
    label: '作品集 / 个人主页',
    max: 200,
    placeholder: '填写可访问的网址',
    wide: true
  }
]
export const contentFields = [
  {
    key: 'education',
    label: '教育背景',
    heading: '02 / 教育背景',
    max: 1500,
    placeholder: '学校 · 专业 · 学历\n起止时间\n主修课程、成绩或相关方向',
    hint: '每行一项，保留与目标岗位有关的信息。'
  },
  {
    key: 'summary',
    label: '专业技能',
    heading: '03 / 专业技能',
    max: 1500,
    placeholder: '写下你熟悉的技术、工具或语言，以及使用经验。',
    hint: '优先展示与岗位相关、能通过经历证明的能力。'
  },
  {
    key: 'experience',
    label: '项目与实习经历',
    heading: '04 / 项目与实习经历',
    max: 8000,
    placeholder:
      '项目 / 公司名称 · 角色 · 起止时间\n· 你解决了什么问题\n· 采取了哪些具体行动\n· 取得了什么成果',
    hint: '用换行区分条目，较长的内容会自动延续到下一页。'
  },
  {
    key: 'campusExperience',
    label: '校园经历',
    heading: '05 / 校园经历',
    max: 4000,
    placeholder: '社团 / 组织 · 职务 · 起止时间\n具体工作与成果',
    hint: '没有相关内容可留空，成稿会自动略过。',
    optional: true
  },
  {
    key: 'awards',
    label: '荣誉与证书',
    heading: '06 / 荣誉与证书',
    max: 2000,
    placeholder: '奖项、证书或语言水平，每行一项。',
    hint: '只填写真实取得的荣誉与证书。',
    optional: true
  }
]
