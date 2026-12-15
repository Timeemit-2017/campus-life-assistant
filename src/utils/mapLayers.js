import { isCompleted, kindMeta, occurrenceStatus } from './schedule.js'
import { periodWindow } from './xmuSchedule.js'

export function filterSchedule(items, kind, period, settings) {
  const window = period ? periodWindow(period, period, settings) : null
  return items.filter(item => !isCompleted(item) &&
    (!kind || item.kind === kind) &&
    (!window || (item.startMinutes < window.endMinutes && item.endMinutes > window.startMinutes)))
}

export function schedulePin(item, now, selectedId) {
  const status = occurrenceStatus(item, now)
  const upcoming = item.kind === 'event' && status.state === 'upcoming' && status.minutesUntil <= 60
  const short = item.kind === 'class' ? item.startPeriod + '-' + item.endPeriod : item.startTime
  return {
    id: item.id, kind: item.kind, x: item.place.x, y: item.place.y,
    title: item.title, timeText: item.timeText, icon: item.icon,
    short: upcoming ? status.minutesUntil + '分钟后' : short,
    color: item.color || kindMeta(item.kind).color,
    ongoing: status.state === 'ongoing',
    showLabel: item.id === selectedId
  }
}

// 相邻标记在屏幕像素空间分组，平移不会改变分组或原始地点坐标。
function clusters(items, width, height, gapX, gapY) {
  const buckets = new Map()
  const groups = []
  for (const item of items) {
    const x = item.x * width / gapX
    const y = item.y * height / gapY
    const col = Math.floor(x)
    const row = Math.floor(y)
    let match
    for (let i = col - 1; !match && i <= col + 1; i++) {
      for (let j = row - 1; j <= row + 1; j++) {
        const group = buckets.get(i + ':' + j)
        if (group && Math.abs(group.x - x) < 1 && Math.abs(group.y - y) < 1) {
          match = group
          break
        }
      }
    }
    if (!match) {
      match = { x, y, items: [] }
      buckets.set(col + ':' + row, match)
      groups.push(match.items)
    }
    match.items.push(item)
  }
  return groups
}

export function scheduleMarkers(pins, width, height, zoom) {
  return clusters(pins, width, height, 88, 36).flatMap(group => {
    if (group.length === 1) return group
    if (zoom >= 2.5 && group.length <= 6) {
      return group.map((pin, index) => ({
        ...pin, x: group[0].x, y: group[0].y,
        dy: (index - (group.length - 1) / 2) * 34
      }))
    }
    const lead = group.find(pin => pin.showLabel) || group.find(pin => pin.ongoing)
      || group.find(pin => pin.kind === 'exam') || group[0]
    return [{
      ...lead, short: group.length + '项', ids: group.map(pin => pin.id),
      title: group.map(pin => pin.title).join('、')
    }]
  })
}

export function billMarkers(groups, width, height, selectedId) {
  return clusters(groups, width, height, 164, 36).map(items => {
    if (items.length === 1) return items[0]
    const lead = items.find(item => item.id === selectedId) || items[0]
    return {
      ...lead,
      name: items.length + '个地点',
      members: items.map(item => item.id),
      count: items.reduce((sum, item) => sum + item.count, 0),
      amount: items.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100
    }
  })
}
