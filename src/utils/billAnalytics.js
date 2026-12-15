import { getMonthStr } from './ledger.js'
import { buildBillHeatCells, filterMapBills, groupBillsByPlace } from './billMap.js'
import { addDays, startOfWeek } from './xmuSchedule.js'

const cents = (item) => Math.round(Number(item.amount) * 100)

export function spendingTrend(records, month, period) {
  const [year, number] = month.split('-').map(Number)
  const dates = []
  const last = new Date(year, number, 0).getDate()
  if (period === 'month') {
    for (let i = -5; i <= 0; i++) {
      const key = getMonthStr(i, month)
      dates.push({ start: key + '-01', end: addDays(getMonthStr(1, key) + '-01', -1), label: key.slice(5) + '月' })
    }
  } else {
    const end = month + '-' + last
    let date = month + '-01'
    while (date <= end) {
      const weekEnd = period === 'week' ? addDays(startOfWeek(date), 6) : date
      const until = weekEnd < end ? weekEnd : end
      const label = period === 'day' ? String(Number(date.slice(-2))) : date.slice(-2) + '–' + until.slice(-2)
      dates.push({ start: date, end: until, label })
      date = addDays(until, 1)
    }
  }
  const expenses = filterMapBills(records, { start: dates[0].start, end: dates[dates.length - 1].end })
  const buckets = dates.map(({ start, end, label }) => {
    const amount = expenses.reduce((sum, item) => item.date >= start && item.date <= end ? sum + cents(item) : sum, 0)
    return { start, end, label, amount: amount / 100 }
  })
  const max = Math.max(1, ...buckets.map(item => item.amount))
  return buckets.map(item => ({ ...item, percent: item.amount / max * 100 }))
}

export function categorySlices(stats) {
  const groups = stats.slice(0, 5).map(item => ({ ...item, categories: [item.name] }))
  const rest = stats.slice(5)
  if (rest.length) {
    groups.push({
      name: '其余分类', color: '#a7b3c4', categories: rest.map(item => item.name),
      amount: rest.reduce((sum, item) => sum + cents(item), 0) / 100
    })
  }
  const total = groups.reduce((sum, item) => sum + cents(item), 0)
  let offset = 0
  return groups.map((item) => {
    const start = offset
    offset += cents(item) / total * 100
    return { ...item, start, end: offset, percent: Math.round(offset - start) }
  })
}

export function merchantRanking(records) {
  const merchants = new Map()
  for (const record of filterMapBills(records)) {
    const name = record.merchant?.trim()
    if (!name) continue
    merchants.set(name, (merchants.get(name) || 0) + cents(record))
  }
  const ranked = [...merchants].sort((a, b) => b[1] - a[1]).slice(0, 5)
  return ranked.map(([name, amount]) => ({ name, amount: amount / 100, percent: 100 * amount / ranked[0][1] }))
}

export function campusSpending(records, places, campuses) {
  const expenses = filterMapBills(records)
  const points = []
  const maps = []
  for (const [campus, meta] of Object.entries(campuses)) {
    const { groups } = groupBillsByPlace(expenses, places, campus, campuses)
    if (!groups.length) continue
    points.push(...groups.map(({ name, count, amount }) => ({ name, count, amount })))
    maps.push({ campus, title: meta.name, image: meta.image, cells: buildBillHeatCells(groups) })
  }
  return {
    maps,
    located: points.reduce((sum, place) => sum + place.count, 0),
    top: points.sort((a, b) => b.count - a.count || b.amount - a.amount).slice(0, 3)
  }
}

export function monthComparison(records, month) {
  function total(offset) {
    const key = getMonthStr(offset, month)
    const selected = filterMapBills(records, { start: key + '-01', end: key + '-31' })
    return selected.reduce((sum, item) => sum + cents(item), 0)
  }
  const current = total(0)
  function change(previous) {
    if (!previous) return '暂无基数'
    const rate = ((current - previous) / previous * 100).toFixed(1)
    return (Number(rate) > 0 ? '+' : '') + rate + '%'
  }
  return { lastMonth: change(total(-1)), lastYear: change(total(-12)) }
}
