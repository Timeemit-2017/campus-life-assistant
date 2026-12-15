import { columns, readExcel, positionFor, reviewBundle, stageRows } from './review.mjs'

const byId = id => document.getElementById(id)
const campus = byId('campus')
const scope = byId('scope')
const query = byId('query')
const sheet = byId('sheet')
const map = byId('map')
const pin = byId('pin')
const anchors = new Map()
let entries = []
let selected
let vectors
let zoom = 1

function status(message) {
  byId('message').textContent = message
}

function problems(errors) {
  byId('errors').textContent = errors.join('\n')
  byId('errors').hidden = errors.length === 0
}

function showPosition() {
  pin.hidden = true
  byId('undo').disabled = !selected || !anchors.has(selected.place.id)
  byId('export').disabled = !anchors.size && !entries.some(entry => entry.isNew)
  if (!selected) {
    byId('title').textContent = '没有匹配的地点'
    byId('coords').textContent = ''
    return
  }
  const { place } = selected
  byId('title').textContent = place.name
  const point = anchors.get(place.id) || positionFor(selected, vectors)
  byId('coords').textContent = point ? '图示坐标  ' + point.x.toFixed(5) + '  /  ' + point.y.toFixed(5) : '待打点'
  if (point) {
    pin.style.left = point.x * 100 + '%'
    pin.style.top = point.y * 100 + '%'
    pin.hidden = false
  }
}

function center() {
  if (pin.hidden) return
  map.scrollTo(pin.offsetLeft - map.clientWidth / 2, pin.offsetTop - map.clientHeight / 2)
}

function showList() {
  const keyword = query.value.trim().toLowerCase()
  const visible = entries.filter(entry => {
    const { place } = entry
    if (entry.campus !== campus.value) return false
    if (scope.value === 'new' && !entry.isNew) return false
    if (scope.value === 'changed' && !anchors.has(place.id)) return false
    return [place.name, ...place.aliases, place.id].join(' ').toLowerCase().includes(keyword)
  })
  if (!visible.includes(selected)) selected = visible[0]
  byId('total').textContent = visible.length + ' 个地点 · 已校准 ' + anchors.size + ' 个'
  const buttons = visible.map(entry => {
    const { place } = entry
    const button = document.createElement('button')
    button.textContent = place.name
    const meta = document.createElement('small')
    const state = anchors.has(place.id) ? '已校准' : entry.isNew ? '新增' : place.cat
    meta.textContent = [state, place.zone, place.id].join(' · ')
    button.append(meta)
    button.setAttribute('aria-pressed', String(entry === selected))
    button.onclick = () => {
      selected = entry
      showList()
      center()
    }
    return button
  })
  byId('records').replaceChildren(...buttons)
  showPosition()
}

function setZoom(value) {
  zoom = Math.max(1, Math.min(8, value))
  byId('minus').disabled = zoom === 1
  byId('plus').disabled = zoom === 8
  byId('scale').textContent = zoom * 100 + '%'
  sheet.style.width = zoom * 100 + '%'
  center()
}

function changeCampus() {
  byId('plan').src = '/' + campus.value + '.svg'
  showList()
  setZoom(1)
}

function showPending() {
  const count = entries.filter(entry => entry.isNew).length
  status('本次新增 ' + count + ' 个地点 · 手动校准 ' + anchors.size + ' 个图示坐标')
}

async function importExcel(event) {
  const file = event.target.files[0]
  if (!file) return
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error('文件超过 5 MB，请拆分导入')
    const rows = readExcel(window.XLSX, await file.arrayBuffer())
    const result = stageRows(rows, entries, vectors)
    problems(result.errors)
    if (result.errors.length) return status('本批未导入，请修正异常行后重试。')
    if (!result.entries.length) return status('没有新增记录')
    entries = [...result.entries, ...entries]
    selected = entries[0]
    scope.value = 'new'
    campus.value = selected.campus
    query.value = ''
    changeCampus()
    showPending()
  } catch (error) {
    problems([error.message])
    status('读取失败，请检查文件和模板')
  } finally {
    event.target.value = ''
  }
}

function download() {
  try {
    const bundle = reviewBundle(entries, anchors, vectors)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }))
    link.download = 'poi-review.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    status('已导出 ' + bundle.changes.length + ' 条待审变更')
  } catch (error) {
    status(error.message)
  }
}

function template() {
  const book = window.XLSX.utils.book_new()
  const tab = window.XLSX.utils.aoa_to_sheet([columns])
  tab['!cols'] = columns.map(() => ({ wch: 20 }))
  window.XLSX.utils.book_append_sheet(book, tab, '校园地点')
  window.XLSX.writeFile(book, '校园地点模板.xlsx')
}

async function start() {
  async function load(name) {
    const response = await fetch('/' + name + '.json')
    if (!response.ok) throw new Error('无法读取 ' + name)
    return response.json()
  }
  const [siming, xiangan, data] = await Promise.all(['siming', 'xiangan', 'vector-maps'].map(load))
  vectors = data
  entries = [siming, xiangan].flatMap(site => site.places.map(place => ({ place, campus: site.campus })))
  changeCampus()
  status('已载入 ' + entries.length + ' 个地点')
  campus.onchange = changeCampus
  scope.onchange = showList
  query.oninput = showList
  byId('plan').onload = center
  byId('file').onchange = importExcel
  byId('template').onclick = template
  byId('export').onclick = download
  byId('plus').onclick = () => setZoom(zoom * 2)
  byId('minus').onclick = () => setZoom(zoom / 2)
  byId('undo').onclick = () => {
    anchors.delete(selected.place.id)
    showList()
    showPending()
  }
  sheet.onclick = event => {
    if (!selected) return
    const rect = sheet.getBoundingClientRect()
    anchors.set(selected.place.id, {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height
    })
    showList()
    showPending()
  }
}

start().catch(error => status(error.message))
