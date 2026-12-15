import { hasMapCoordinates, locationOnVectorMap } from './map.js'

// 只用底图道路中共享的顶点连边；相交但不连通的桥梁不额外打通。
export function roadGraph(svg, bounds) {
  const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/) || []
  if (!w || !h) throw new Error('无法读取底图尺寸')
  const roads = svg.split('id="roads"')[1]?.split('id="buildings"')[0]
  if (!roads) throw new Error('没有可用的校园路网')
  const width = (bounds.east - bounds.west) * 111320 * Math.cos(bounds.north * Math.PI / 180)
  const height = (bounds.north - bounds.south) * 111320
  const distance = (a, b) => Math.hypot((a.x - b.x) * width, (a.y - b.y) * height)
  const nodes = new Map()
  for (const path of roads.match(/<path d="[^"]+"/g) || []) {
    let previous = null
    for (const [, op, x, y] of path.matchAll(/([ML])(-?[\d.]+),(-?[\d.]+)/g)) {
      const key = x + ':' + y
      if (!nodes.has(key)) nodes.set(key, { x: x / w, y: y / h, edges: new Map() })
      const point = nodes.get(key)
      if (op === 'L' && previous) {
        const meters = distance(point, previous)
        point.edges.set(previous, meters)
        previous.edges.set(point, meters)
      }
      previous = point
    }
  }
  // 只在载入底图时标记连通分量，不把独立支路强行并入主路。
  let component = 0
  for (const node of nodes.values()) {
    if (node.component) continue
    component++
    const queue = new Set([node])
    for (const point of queue) {
      point.component = component
      for (const neighbor of point.edges.keys()) queue.add(neighbor)
    }
  }
  return { nodes: [...nodes.values()], bounds, distance }
}

const MAX_ACCESS_METERS = 150

function nearbyRoads(graph, point) {
  const nearest = new Map()
  for (const node of graph.nodes) {
    const meters = graph.distance(node, point)
    if (meters >= MAX_ACCESS_METERS) continue
    const previous = nearest.get(node.component)
    if (!previous || meters < previous.meters) nearest.set(node.component, { node, meters })
  }
  return nearest
}

function accessPoints(graph, from, to) {
  const starts = nearbyRoads(graph, from)
  const ends = nearbyRoads(graph, to)
  let best = null
  for (const [component, start] of starts) {
    const end = ends.get(component)
    if (!end) continue
    const meters = start.meters + end.meters
    if (!best || meters < best.meters) best = { start: start.node, end: end.node, meters }
  }
  return best
}

// 仅在改变起终点时运行 A*，不在地图拖动时搜索。
function traceRoads(graph, start, end) {
  const queue = new Set([start])
  const parent = new Map()
  const costs = new Map([[start, 0]])
  const score = new Map([[start, 0]])
  while (queue.size) {
    let best = null
    for (const node of queue) {
      if (!best || score.get(node) < score.get(best)) best = node
    }
    if (best === end) {
      const path = []
      for (let node = best; node; node = parent.get(node)) path.push({ x: node.x, y: node.y })
      return path.reverse()
    }
    queue.delete(best)
    for (const [node, meters] of best.edges) {
      const cost = costs.get(best) + meters
      if (cost >= (costs.get(node) ?? Infinity)) continue
      parent.set(node, best)
      queue.add(node)
      costs.set(node, cost)
      score.set(node, cost + graph.distance(node, end))
    }
  }
  return null
}

export function campusRoute(graph, origin, destination, mode = 'walk') {
  if (![origin, destination].every(hasMapCoordinates)) return null
  const from = locationOnVectorMap(origin, graph.bounds)
  const to = locationOnVectorMap(destination, graph.bounds)
  if (!from || !to) return null
  const access = accessPoints(graph, from, to)
  if (!access) return null
  const road = traceRoads(graph, access.start, access.end)
  if (!road) return null
  const points = [from, ...road, to]
  const meters = Math.round(points.slice(1).reduce((sum, point, i) => sum + graph.distance(points[i], point), 0))
  return { points, meters, minutes: Math.ceil(meters / (mode === 'bike' ? 200 : 75)) }
}

const graphs = new Map()
export async function loadRoads(meta) {
  if (!graphs.has(meta.image)) {
    let svg
    // #ifdef H5
    const response = await fetch(meta.image)
    if (!response.ok) throw new Error('底图暂不可用')
    svg = await response.text()
    // #endif
    // #ifdef MP-WEIXIN
    svg = wx.getFileSystemManager().readFileSync(meta.image.slice(1), 'utf8')
    // #endif
    if (!svg) throw new Error('当前端请使用系统导航')
    graphs.set(meta.image, roadGraph(svg, meta.bounds))
  }
  return graphs.get(meta.image)
}
