import { PLACE_CATEGORIES } from './xmuMapData'

export const SHUTTLE_URL = 'https://xaxq.xmu.edu.cn/xycx/bcxx.htm'
export const PLACE_STATUS_LABELS = {
  'planned-in-source': '原图标注规划在建 · 现状待核实',
  'historical-in-source': '道路图历史名称 · 请查看现址说明',
  'unverified-source': '来源记录存在疑点 · 待核实'
}
export const PLACE_COLORS = {
  教学: '#1a5ba8',
  科研: '#7659a7',
  宿舍: '#99684b',
  食堂: '#d46022',
  校门: '#3e607c',
  运动: '#2e8b57',
  服务: '#93557d',
  地标: '#087f88',
  交通: '#386fa4',
  收藏: '#b87818'
}
export const PLACE_ICONS = {
  教学: 'school',
  科研: 'school',
  宿舍: 'bed',
  食堂: 'food',
  校门: 'pin',
  运动: 'sport',
  服务: 'pin',
  地标: 'compass',
  交通: 'bus'
}
export const BILL_ICONS = {
  餐饮: 'food', 学习: 'school', 交通: 'bus', 购物: 'bag', 娱乐: 'star',
  医疗: 'cross', 生活费: 'wallet', 兼职: 'wallet', 奖学金: 'school'
}
export const QUICK_CATEGORIES = [
  { cat: '食堂', label: '美食', icon: 'food' },
  { cat: '教学', label: '教学', icon: 'school' },
  { cat: '宿舍', label: '宿舍', icon: 'bed' },
  { cat: '运动', label: '运动', icon: 'sport' },
  { cat: '收藏', label: '收藏', icon: 'star' }
]
export const EXTRA_CATEGORIES = PLACE_CATEGORIES.filter(
  (c) => !QUICK_CATEGORIES.some((i) => i.cat === c)
)
