function drawHeatmap(ctx, map, left) {
  const size = 136
  const top = 352
  ctx.setFillStyle('#e6ede9')
  ctx.fillRect(left, top, size, size)
  if (map.base) ctx.drawImage(map.base, left, top, size, size)
  for (let i = 0; i < 12 && !map.base; i++) {
    ctx.setFillStyle('#f9fbfa')
    ctx.fillRect(left + i * size / 12, top, 1, size)
    ctx.fillRect(left, top + i * size / 12, size, 1)
  }
  for (const cell of map.cells) {
    const edge = Math.round(cell.size * size)
    const hue = cell.intensity > 0.65 ? '#dc6053' : cell.intensity > 0.33 ? '#ecb751' : '#5aaa82'
    ctx.setFillStyle(hue)
    ctx.fillRect(left + cell.x * size, top + cell.y * size, edge, edge)
  }
}

export function drawMonthlyReport(ctx, { month, summary, comparison, locations }) {
  const navy = '#28485b'
  const muted = '#59727d'
  const white = '#ffffff'
  function label(value, x, y, size = 14, color = navy, align = 'left') {
    ctx.setTextAlign(align)
    ctx.setFontSize(size)
    ctx.setFillStyle(color)
    ctx.fillText(value, x, y)
  }
  ctx.setFillStyle('#f7faf8')
  ctx.fillRect(0, 0, 360, 540)
  ctx.setFillStyle(navy)
  ctx.fillRect(0, 0, 360, 146)
  label(month + '  /  校园消费月报', 24, 34, 16, white)
  label('总支出', 24, 61, 12, '#bfd9d6')
  label('¥' + summary.expense, 24, 97, summary.expense.length > 12 ? 23 : 32, white)
  label('环比 ' + comparison.lastMonth, 24, 125, 12, white)
  label('同比 ' + comparison.lastYear, 188, 125, 12, white)
  const first = summary.categoryStats[0]
  label('最大支出分类', 24, 177, 13, muted)
  label(first.name + ' · ' + first.percent + '%', 336, 177, 15, navy, 'right')
  label('常去地点', 24, 215, 16)
  label('消费次数', 336, 215, 12, muted, 'right')
  locations.top.forEach((place, i) => {
    const y = 243 + i * 24
    const name = place.name.length > 16 ? place.name.slice(0, 15) + '…' : place.name
    label((i + 1) + '.   ' + name, 24, y, 14)
    label(place.count + ' 笔', 336, y, 14, navy, 'right')
  })
  if (!locations.top.length) label('本月尚无带位置的支出', 24, 249, 13, muted)
  label('消费热力', 24, 328, 16)
  label('各校区内按金额着色', 336, 328, 12, muted, 'right')
  locations.maps.forEach((map, index) => {
    const left = locations.maps.length === 1 ? 112 : 24 + 176 * index
    drawHeatmap(ctx, map, left)
    label(map.title, left + 68, 513, 13, muted, 'center')
  })
  if (!locations.maps.length) label('未标注地点，暂无热力图', 180, 425, 13, muted, 'center')
}
