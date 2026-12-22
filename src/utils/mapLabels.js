const overlaps = (a, b, gap = 4) =>
  a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y
const inside = (box, area) =>
  box.x >= area.x &&
  box.y >= area.y &&
  box.x + box.w <= area.x + area.w &&
  box.y + box.h <= area.y + area.h

export function locationLabelLayout(point, { width, insets = {} }) {
  const w = 70
  const h = 26
  const dx = point.x + 18 + w <= width - (insets.right || 0) - 6 ? 18 : -18 - w
  return { x: point.x + dx, y: point.y - h / 2, w, h, dx, dy: -h / 2 }
}

const priority = { 地标: 1, 校门: 2, 食堂: 3, 运动: 4, 教学: 5, 交通: 6, 科研: 7, 服务: 8, 宿舍: 9 }

function rank(point, selectedId) {
  if (point.id === selectedId) return -1
  if (point.status) return 10
  if (point.name.endsWith('图书馆') || point.name === '芙蓉湖') return 0
  return priority[point.cat] ?? 10
}

export const MAX_LABEL_WIDTH = 230

function placeLabel(point, area, frame, occupied, gap, selected = false) {
  const textWidth = [...point.name].reduce(
    (sum, char) => sum + (char.codePointAt(0) <= 0x7f ? 8 : 13.5), 0
  )
  const w = Math.min(MAX_LABEL_WIDTH, frame.w, Math.ceil(textWidth + 12))
  const h = 24
  const offsets = [
    [gap, -h / 2], [-gap - w, -h / 2]
  ]
  if (selected) offsets.push([-w / 2, gap], [-w / 2, -gap - h])
  // 优先避开面板，边缘处允许文字由地图容器自然裁切。
  const candidates = offsets.map(([dx, dy]) => ({
    x: point.screenX + dx, y: point.screenY + dy, w, h, dx, dy
  })).filter(box => overlaps(box, frame, 0) && !occupied.some(other => overlaps(box, other)))
  return candidates.find(box => inside(box, area)) ||
    candidates.find(box => inside(box, frame)) || candidates[0] || null
}

// 先给高优先级地点留出图标和文字空间，只移动文字，不移动图上锚点。
export function layoutMapLabels(points, {
  width, height, insets = {}, selectedId, showLabels = true, scale = 1,
  filtered = false, location = null, overlays = []
}) {
  const area = {
    x: (insets.left || 0) + 4,
    y: (insets.top || 0) + 4,
    w: width - (insets.left || 0) - (insets.right || 0) - 8,
    h: height - (insets.top || 0) - (insets.bottom || 0) - 8
  }
  const occupied = overlays.map(({ x, y, showLabel }) => {
    const w = showLabel ? 176 : 60
    const h = showLabel ? 58 : 34
    return { x: x - w / 2, y: y - h, w, h }
  })
  const frame = { x: 0, y: 0, w: width, h: height }
  if (location) {
    occupied.push(
      { x: location.x - 16, y: location.y - 16, w: 32, h: 32 },
      locationLabelLayout(location, { width, insets })
    )
  }
  const compact = width <= 480
  const ordered = points.map(point => ({ point, level: rank(point, selectedId) }))
    .sort((a, b) => a.level - b.level)
  const pins = []
  for (const { point, level } of ordered) {
    const selected = point.id === selectedId
    const prominent = level <= 4 || filtered
    const detail = filtered || scale >= 2
    const radius = selected ? 15 : prominent ? 13 : 5
    const mark = {
      x: point.screenX - radius, y: point.screenY - radius, w: radius * 2, h: radius * 2
    }
    const visible = overlaps(mark, frame, 0)
    if (!selected && occupied.some(box => overlaps(mark, box, detail ? 5 : compact ? 18 : 12))) continue
    const eligible = selected || (showLabels && (prominent || detail || level === 5))
    const label = eligible && width > 0 && height > 0
      ? placeLabel(point, area, frame, occupied, selected ? 19 : radius + 2, selected)
      : null
    if (!visible && !label) continue
    if (showLabels && !detail && !prominent && !label) continue
    occupied.push(mark)
    if (label) occupied.push(label)
    pins.push({ ...point, prominent, label })
  }
  return pins
}
