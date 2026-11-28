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

// Screen-space labels move around their fixed map anchors; the anchors never move.
export function layoutMapLabels(
  points,
  {
    width,
    height,
    insets = {},
    selectedId,
    showLabels = true,
    scale = 1,
    total = points.length,
    location = null
  }
) {
  const area = {
    x: (insets.left || 0) + 6,
    y: (insets.top || 0) + 6,
    w: width - (insets.left || 0) - (insets.right || 0) - 12,
    h: height - (insets.top || 0) - (insets.bottom || 0) - 12
  }
  const occupied = location
    ? [
        { x: location.x - 14, y: location.y - 14, w: 28, h: 28 },
        locationLabelLayout(location, { width, insets })
      ]
    : []
  const ordered = [...points].sort(
    (a, b) => Number(b.id === selectedId) - Number(a.id === selectedId)
  )
  return ordered.map((point) => {
    const selected = point.id === selectedId
    const eligible =
      selected ||
      (showLabels &&
        (scale >= 2 ||
          total < 25 ||
          ['校门', '地标'].includes(point.cat) ||
          point.name.includes('图书馆')))
    if (!eligible || area.w <= 0 || area.h < 28) return { ...point, label: null }
    const textWidth = [...point.name].reduce(
      (sum, char) => sum + (char.codePointAt(0) <= 0x7f ? 7.5 : 12),
      0
    )
    const w = Math.min(240, area.w, Math.ceil(textWidth + (selected ? 20 : 16)))
    const h = 28
    const gap = selected ? 17 : 12
    const offsets = [
      [gap, -h / 2],
      [-gap - w, -h / 2],
      [-w / 2, -gap - h],
      [-w / 2, gap],
      [gap, -gap - h],
      [-gap - w, -gap - h],
      [gap, gap],
      [-gap - w, gap]
    ]
    const candidates = offsets
      .map(([dx, dy]) => ({ x: point.screenX + dx, y: point.screenY + dy, w, h, dx, dy }))
      .filter((box) => inside(box, area) && !occupied.some((other) => overlaps(box, other)))
    // Avoid covering another dot, even if its own label was suppressed.
    const cost = (box) =>
      points.reduce(
        (sum, other) =>
          sum +
          Number(
            other.id !== point.id &&
              overlaps(box, { x: other.screenX - 5, y: other.screenY - 5, w: 10, h: 10 }, 2)
          ),
        0
      )
    let best = null
    let bestCost = Infinity
    for (const box of candidates) {
      const score = cost(box)
      if (score < bestCost) {
        best = box
        bestCost = score
      }
      if (score === 0) break
    }
    const label = best && (selected || bestCost === 0) ? best : null
    if (label) occupied.push(label)
    return { ...point, label }
  })
}
