import { walkingEstimate, hasMapCoordinates } from './map.js'
import { campusRoute, loadRoads } from './campusRoute.js'

let current = null

export function updateTravelPosition(point) {
  current = point && { ...point, received: Date.now() }
}

export function recentTravelPosition() {
  return current && Date.now() - current.received < 5 * 60000 ? current : null
}

export async function travelAdvice(origin, place, meta, minutesUntil) {
  if (!hasMapCoordinates(origin) || !hasMapCoordinates(place)) return null
  let route
  if (meta) {
    try {
      const roads = await loadRoads(meta)
      route = campusRoute(roads, origin, place)
    } catch {
      // 底图不可读时，明确标注为直线估算。
    }
  }
  const { meters, minutes } = route || walkingEstimate(origin, place)
  return { meters, minutes, urgent: minutes + 5 > minutesUntil, byRoad: Boolean(route) }
}
