/**
 * 中国法定节假日与调休（2026-2027）。
 * 数据来源：国务院办公厅放假通知，经由 GitHub NateScarlet/holiday-cn 整理。
 * https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm
 * https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm
 *
 * 仅作为日历标记与提示：教学周仍按自然周计算，不自动删除或移动课程。
 */
export const HOLIDAY_SOURCE = Object.freeze({
  title: '国务院办公厅 · 法定节假日安排',
  url: 'https://github.com/NateScarlet/holiday-cn',
  papers: [
  "https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm",
  "https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm"
]
})

const HOLIDAYS = {
  "2026-01-01": {
    "name": "元旦",
    "off": true
  },
  "2026-01-02": {
    "name": "元旦",
    "off": true
  },
  "2026-01-03": {
    "name": "元旦",
    "off": true
  },
  "2026-01-04": {
    "name": "元旦",
    "off": false
  },
  "2026-02-14": {
    "name": "春节",
    "off": false
  },
  "2026-02-15": {
    "name": "春节",
    "off": true
  },
  "2026-02-16": {
    "name": "春节",
    "off": true
  },
  "2026-02-17": {
    "name": "春节",
    "off": true
  },
  "2026-02-18": {
    "name": "春节",
    "off": true
  },
  "2026-02-19": {
    "name": "春节",
    "off": true
  },
  "2026-02-20": {
    "name": "春节",
    "off": true
  },
  "2026-02-21": {
    "name": "春节",
    "off": true
  },
  "2026-02-22": {
    "name": "春节",
    "off": true
  },
  "2026-02-23": {
    "name": "春节",
    "off": true
  },
  "2026-02-28": {
    "name": "春节",
    "off": false
  },
  "2026-04-04": {
    "name": "清明节",
    "off": true
  },
  "2026-04-05": {
    "name": "清明节",
    "off": true
  },
  "2026-04-06": {
    "name": "清明节",
    "off": true
  },
  "2026-05-01": {
    "name": "劳动节",
    "off": true
  },
  "2026-05-02": {
    "name": "劳动节",
    "off": true
  },
  "2026-05-03": {
    "name": "劳动节",
    "off": true
  },
  "2026-05-04": {
    "name": "劳动节",
    "off": true
  },
  "2026-05-05": {
    "name": "劳动节",
    "off": true
  },
  "2026-05-09": {
    "name": "劳动节",
    "off": false
  },
  "2026-06-19": {
    "name": "端午节",
    "off": true
  },
  "2026-06-20": {
    "name": "端午节",
    "off": true
  },
  "2026-06-21": {
    "name": "端午节",
    "off": true
  },
  "2026-09-20": {
    "name": "国庆节",
    "off": false
  },
  "2026-09-25": {
    "name": "中秋节",
    "off": true
  },
  "2026-09-26": {
    "name": "中秋节",
    "off": true
  },
  "2026-09-27": {
    "name": "中秋节",
    "off": true
  },
  "2026-10-01": {
    "name": "国庆节",
    "off": true
  },
  "2026-10-02": {
    "name": "国庆节",
    "off": true
  },
  "2026-10-03": {
    "name": "国庆节",
    "off": true
  },
  "2026-10-04": {
    "name": "国庆节",
    "off": true
  },
  "2026-10-05": {
    "name": "国庆节",
    "off": true
  },
  "2026-10-06": {
    "name": "国庆节",
    "off": true
  },
  "2026-10-07": {
    "name": "国庆节",
    "off": true
  },
  "2026-10-10": {
    "name": "国庆节",
    "off": false
  },
  "2027-01-01": {
    "name": "元旦",
    "off": true
  },
  "2027-01-02": {
    "name": "元旦",
    "off": true
  },
  "2027-01-03": {
    "name": "元旦",
    "off": true
  },
  "2027-01-31": {
    "name": "春节",
    "off": false
  },
  "2027-02-05": {
    "name": "春节",
    "off": true
  },
  "2027-02-06": {
    "name": "春节",
    "off": true
  },
  "2027-02-07": {
    "name": "春节",
    "off": true
  },
  "2027-02-08": {
    "name": "春节",
    "off": true
  },
  "2027-02-09": {
    "name": "春节",
    "off": true
  },
  "2027-02-10": {
    "name": "春节",
    "off": true
  },
  "2027-02-11": {
    "name": "春节",
    "off": true
  },
  "2027-02-12": {
    "name": "春节",
    "off": true
  },
  "2027-02-13": {
    "name": "春节",
    "off": true
  },
  "2027-02-14": {
    "name": "春节",
    "off": false
  },
  "2027-04-03": {
    "name": "清明节",
    "off": true
  },
  "2027-04-04": {
    "name": "清明节",
    "off": true
  },
  "2027-04-05": {
    "name": "清明节",
    "off": true
  },
  "2027-05-01": {
    "name": "劳动节",
    "off": true
  },
  "2027-05-02": {
    "name": "劳动节",
    "off": true
  },
  "2027-05-03": {
    "name": "劳动节",
    "off": true
  },
  "2027-05-04": {
    "name": "劳动节",
    "off": true
  },
  "2027-05-05": {
    "name": "劳动节",
    "off": true
  },
  "2027-05-08": {
    "name": "劳动节",
    "off": false
  },
  "2027-06-09": {
    "name": "端午节",
    "off": true
  },
  "2027-09-15": {
    "name": "中秋节",
    "off": true
  },
  "2027-09-26": {
    "name": "国庆节",
    "off": false
  },
  "2027-10-01": {
    "name": "国庆节",
    "off": true
  },
  "2027-10-02": {
    "name": "国庆节",
    "off": true
  },
  "2027-10-03": {
    "name": "国庆节",
    "off": true
  },
  "2027-10-04": {
    "name": "国庆节",
    "off": true
  },
  "2027-10-05": {
    "name": "国庆节",
    "off": true
  },
  "2027-10-06": {
    "name": "国庆节",
    "off": true
  },
  "2027-10-07": {
    "name": "国庆节",
    "off": true
  },
  "2027-10-09": {
    "name": "国庆节",
    "off": false
  }
}

export function holidayFor(key) {
  return HOLIDAYS[key] || null
}

export function isHoliday(key) {
  return Boolean(HOLIDAYS[key]?.off)
}

export function isMakeupWorkday(key) {
  return Boolean(HOLIDAYS[key] && !HOLIDAYS[key].off)
}

export function holidayLabel(key) {
  const holiday = holidayFor(key)
  if (!holiday) return ''
  return holiday.off ? holiday.name : `${holiday.name}（调休上班）`
}
