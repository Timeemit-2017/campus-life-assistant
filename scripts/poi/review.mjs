import { locationOnVectorMap } from '../../src/utils/map.js'

export const columns = ['校区', '编号', '名称', '类型', '片区', '别名', '经度', '纬度', '楼层说明', '开放时间', '来源']
const campuses = new Map([['思明', 'siming'], ['翔安', 'xiangan'], ['siming', 'siming'], ['xiangan', 'xiangan']])
const categories = ['教学', '科研', '宿舍', '食堂', '校门', '运动', '服务', '地标', '交通']
const clean = value => String(value ?? '').trim()
const rounded = value => Math.round(value * 1e7) / 1e7

export function positionFor(entry, vectors) {
  const position = vectors[entry.campus].positions[entry.place.id]
  if (position) return { x: position.x, y: position.y }
  const point = locationOnVectorMap(entry.place, vectors[entry.campus].bounds)
  return point ? { x: rounded(point.x), y: rounded(point.y) } : null
}

export function readExcel(XLSX, bytes) {
  const book = XLSX.read(bytes, { type: 'array', sheets: 0, sheetRows: 2002 })
  const sheet = book.Sheets[book.SheetNames[0]]
  if (!sheet || !sheet['!ref']) throw new Error('工作表为空')
  const area = XLSX.utils.decode_range(sheet['!fullref'] || sheet['!ref'])
  if (area.e.r > 2000 || area.e.c >= 30) throw new Error('单次最多导入 2000 行、30 列')
  if (Object.values(sheet).some(cell => cell?.f)) throw new Error('请先将公式转换为数值')
  const [header, ...rows] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: true })
  if (!columns.every((column, i) => clean(header[i]) === column)) throw new Error('表头与模板不一致')
  return rows
}

export function stageRows(rows, existing, vectors) {
  const entries = []
  const errors = []
  const ids = new Set(existing.map(entry => entry.place.id))
  const names = new Set(existing.map(entry => entry.campus + ':' + entry.place.name))
  for (const [index, row] of rows.entries()) {
    if (!row.some(cell => clean(cell))) continue
    const [site, identifier, name, cat, zone, aliases, lng, lat, floor, hours, source] = row.map(clean)
    const campus = campuses.get(site.replace(/校区$/, ''))
    const id = Number(identifier)
    const reasons = []
    if (!campus) reasons.push('未知校区')
    if (!/^[1-9]\d*$/.test(identifier) || !Number.isSafeInteger(id)) reasons.push('编号须为正整数')
    else if (ids.has(id)) reasons.push('编号已存在')
    if (!name || name.length > 60) reasons.push('名称须为 1 至 60 字')
    else if (names.has(campus + ':' + name)) reasons.push('同校区名称重复')
    if (!categories.includes(cat)) reasons.push('类型不在分类表内')
    if (!zone || !source) reasons.push('请填写片区和来源')
    const place = { id, name, cat, zone, aliases: [...new Set(aliases.split(/[、,，;；]/).map(clean).filter(Boolean))] }
    if (floor) place.floor = floor
    if (hours) place.openingHours = hours
    if (/^https?:\/\//i.test(source)) place.sourceUrl = source
    else place.sourceNote = source
    const entry = { campus, place, isNew: true }
    if (lng || lat) {
      place.lng = Number(lng)
      place.lat = Number(lat)
      place.coordinateCrs = 'GCJ-02'
      place.coordinateSource = 'manual-review'
      if (campus && (!lng || !lat || !positionFor(entry, vectors))) reasons.push('经纬度不完整或超出校区')
    }
    if (reasons.length) {
      errors.push('第 ' + (index + 2) + ' 行：' + reasons.join('、'))
      continue
    }
    ids.add(id)
    names.add(campus + ':' + name)
    entries.push(entry)
  }
  return { entries, errors }
}

export function reviewBundle(entries, anchors, vectors) {
  const changes = []
  for (const entry of entries) {
    const { place, campus, isNew } = entry
    if (!isNew && !anchors.has(place.id)) continue
    const original = positionFor(entry, vectors)
    const point = anchors.get(place.id) || original
    if (!point || ![point.x, point.y].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) {
      throw new Error('请先校准「' + place.name + '」')
    }
    const position = { x: rounded(point.x), y: rounded(point.y) }
    if (anchors.has(place.id)) position.reviewMethod = 'manual-display-anchor'
    changes.push({
      campus, id: place.id, name: place.name, action: isNew ? 'add' : 'move-display-anchor',
      place: isNew ? place : undefined, previousPosition: original, position
    })
  }
  if (!changes.length) throw new Error('没有待审变更')
  return { version: 1, status: 'pending-review', changes }
}
