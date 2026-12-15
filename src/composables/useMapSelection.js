import { computed, nextTick } from 'vue'
import { calcDistanceText } from '@/utils/xmuMapData'
import { STORAGE_KEYS, getStorage, setStorage } from '@/utils/storage'
import {
  hasMapCoordinates, openPlaceNavigation, nearestPlace, vectorMapToLatLng, walkingEstimate
} from '@/utils/map'

export function useMapSelection({
  atlas, campus, meta, campusPlaces, nativeMap, selectedId, favorites, toggleFavorite,
  position, pinAction, following, route, routeTarget, choices, overlay, mappedBills,
  activeScheduleId, showingBills, expanded, selectedCell, closeBills, switchCampus
}) {
  const distanceTo = (place) =>
    position.value && hasMapCoordinates(place)
      ? calcDistanceText(position.value.lat, position.value.lng, place.lat, place.lng)
      : ''

  function alignBubble() {
    const pin = pinAction.value
    if (!pin || nativeMap.value) return
    const point = { x: pin.nx, y: pin.ny }
    atlas.value?.focus(point)
    Object.assign(pin, atlas.value?.anchorForPoint(point))
  }

  function clearSelection() {
    selectedId.value = null
    pinAction.value = null
  }
  /** 用给定锚点（或地点在当前地图上的位置）打开对应地点的操作气泡。 */
  function openPlaceBubble(place, anchor = null) {
    if (!place) return
    const point = { nx: place.x, ny: place.y }
    const coords = hasMapCoordinates(place)
      ? { lat: place.lat, lng: place.lng }
      : null
    pinAction.value = {
      ...anchor,
      ...point,
      place: place.freePoint ? null : place,
      coords
    }
  }
  function selectPlace(place) {
    if (!place) return
    closeRoute()
    choices.value = []
    activeScheduleId.value = ''
    selectedId.value = place.id
    overlay.value = ''
    following.value = false
    nextTick(() => {
      if (selectedId.value !== place.id) return
      if (!nativeMap.value) atlas.value?.focus(place)
      const anchor =
        !nativeMap.value && Number.isFinite(place.x) && Number.isFinite(place.y)
          ? atlas.value?.anchorForPoint(place)
          : null
      openPlaceBubble(place, anchor)
    })
  }
  function closePinAction() {
    clearSelection()
    activeScheduleId.value = ''
  }
  /** 点击地图空白处：匹配最近地点，弹出"收藏 / 记账 / 日程 / 导航"操作层。 */
  function onBlankTap(payload) {
    if (routeTarget.value) return closeRoute()
    if (choices.value.length) {
      choices.value = []
      return
    }
    if (overlay.value) {
      overlay.value = ''
      return
    }
    if (pinAction.value) return closePinAction()
    if (showingBills.value) {
      selectedCell.value = null
      expanded.value = false
      return
    }
    // 打开日程卡时点击空白处只关闭日程卡，不弹出气泡
    if (activeScheduleId.value) return closePinAction()
    // 点击空白处时取消地点/日程圆点的高亮
    selectedId.value = null
    activeScheduleId.value = ''
    const match = nearestPlace(campusPlaces.value, payload.nx, payload.ny)
    pinAction.value = {
      ...payload,
      place: match?.place || null,
      coords: vectorMapToLatLng(payload, meta.value.bounds)
    }
  }

  /** 点击地点圆点：同样弹出操作气泡，而不是打开底部地点详情。 */
  function onPlacePinTap(place, anchor) {
    closeRoute()
    if (place?.members) {
      closePinAction()
      choices.value = mappedBills.value.groups.filter(group => place.members.includes(group.id))
        .map(group => ({ id: group.id, place: group, label: `${group.name} · ¥${group.amount.toFixed(2)} · ${group.count}笔` }))
      return
    }
    if (!place) return
    overlay.value = ''
    selectedId.value = place.id
    following.value = false
    activeScheduleId.value = ''
    openPlaceBubble(place, anchor)
  }

  const pinFavorited = computed(() =>
    pinAction.value?.place ? favorites.value.includes(pinAction.value.place.id) : false
  )

  const pinDistance = computed(() => {
    const action = pinAction.value
    if (!action || !position.value) return ''
    if (action.place && hasMapCoordinates(action.place)) return distanceTo(action.place)
    if (
      Number.isFinite(action.coords?.lat) &&
      Number.isFinite(action.coords?.lng)
    ) {
      return calcDistanceText(
        position.value.lat,
        position.value.lng,
        action.coords.lat,
        action.coords.lng
      )
    }
    return ''
  })

  function togglePinFavorite() {
    const place = pinAction.value?.place
    if (!place) return
    toggleFavorite(place.id)
  }

  function navigateFromPin(target) {
    const action = pinAction.value
    if (!action && !target) return
    // 没匹配到地点时也能导航到纯坐标点，标题回落为“此处”
    const destination =
      target ||
      action?.place ||
      (action?.coords && {
        name: '此处',
        zone: meta.value.name,
        campus: campus.value,
        lat: action.coords.lat,
        lng: action.coords.lng
      })
    if (!hasMapCoordinates(destination)) {
      if (destination?.name && destination.name !== '此处') {
        uni.setClipboardData({
          data: `厦门大学${meta.value.name} ${destination.name}`,
          fail: () => uni.showToast({ title: '复制地点失败，请重试', icon: 'none' })
        })
      } else {
        uni.showToast({ title: '该位置缺少坐标，无法导航', icon: 'none' })
      }
      return
    }
    pinAction.value = null
    planRoute(destination)
  }

  function planRoute(place) {
    if (!hasMapCoordinates(place)) return openPlaceNavigation(place, position.value)
    choices.value = []
    closeBills()
    closePinAction()
    if (place.campus && place.campus !== campus.value) switchCampus(place.campus)
    overlay.value = ''
    nativeMap.value = false
    routeTarget.value = place
    selectedId.value = place.id || null
    nextTick(() => atlas.value?.focus(place))
  }

  function drawRoute(points) {
    route.value = points
    if (points.length) nextTick(() => atlas.value?.fitPoints(points))
  }

  function closeRoute() {
    if (!routeTarget.value) return
    routeTarget.value = null
    route.value = []
    selectedId.value = null
  }

  function nearby(point) {
    closeRoute()
    const origin = vectorMapToLatLng(point, meta.value.bounds)
    if (!origin) return
    closeBills()
    closePinAction()
    overlay.value = ''
    choices.value = campusPlaces.value.filter(hasMapCoordinates)
      .map(place => ({ place, meters: Math.round(walkingEstimate(origin, place).meters / 1.15) }))
      .sort((a, b) => a.meters - b.meters)
      .slice(0, 15)
      .map(({ place, meters }) => ({
        id: place.id, place, nearby: true, label: place.name + ' · 约' + meters + '米 · 去这里'
      }))
  }

  function correctPlace() {
    const place = pinAction.value?.place
    if (!place) return
    uni.showModal({
      title: '纠正' + place.name,
      editable: true,
      placeholderText: '名称、坐标或开放时间有误？',
      success({ confirm, content }) {
        const note = content?.trim()
        if (!confirm || !note) return
        const key = STORAGE_KEYS.MAP_CORRECTIONS
        const feedback = { id: place.id, campus: place.campus, name: place.name, note, date: Date.now() }
        const saved = setStorage(key, [...getStorage(key, []), feedback])
        uni.showToast({ title: saved ? '已记录，可随本机数据导出' : '保存失败', icon: 'none' })
      }
    })
  }

  return {
    clearSelection, selectPlace, onPlacePinTap, onBlankTap, pinFavorited, pinDistance,
    togglePinFavorite, closePinAction, alignBubble, drawRoute, closeRoute, navigateFromPin,
    nearby, planRoute, correctPlace
  }
}
