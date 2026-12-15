import { computed, nextTick, reactive, watch } from 'vue'
import { CAMPUS_META } from '@/utils/xmuMapData'
import { hasMapCoordinates, locationOnVectorMap } from '@/utils/map'
import { useCampusLocation } from './useCampusLocation'
import { updateTravelPosition } from '@/utils/travelAdvice'

export function useMapPosition({
  meta, campus, campusPlaces, filteredPlaces, selectedId, atlas, following, overlay,
  nativeMap, switchCampus
}) {
  const {
    position,
    status: locationStatus,
    error: locationError,
    start: startLocation,
    stop: stopTracking
  } = useCampusLocation()
  const mapCenter = reactive({ ...meta.value })
  const activePlace = computed(
    () => campusPlaces.value.find((p) => p.id === selectedId.value) || null
  )
  const overviewPoint = computed(() =>
    locationOnVectorMap({ lat: meta.value.lat, lng: meta.value.lng }, meta.value.bounds)
  )
  const mapLocation = computed(() => locationOnVectorMap(position.value, meta.value.bounds))
  const otherCampus = computed(() => {
    if (!position.value || mapLocation.value) return null
    return Object.keys(CAMPUS_META).find(key =>
      key !== campus.value && locationOnVectorMap(position.value, CAMPUS_META[key].bounds))
  })
  const locationHeadline = computed(() => {
    if (locationError.value) return locationError.value
    if (locationStatus.value === 'locating') return '正在获取你的位置…'
    if (!mapLocation.value) return '当前位置超出图上定位覆盖范围'
    return locationStatus.value === 'tracking' ? '位置持续更新中' : '已获取当前位置'
  })
  const locationDetail = computed(() => {
    if (!position.value) return ''
    const accuracy = position.value.accuracy
    const precision = Number.isFinite(accuracy)
      ? `精度约 ${Math.round(accuracy)} 米`
      : '设备未提供精度'
    if (accuracy > 100) return precision + ' · 当前定位较粗略'
    return precision + (mapLocation.value ? ' · 蓝色范围为定位精度' : '')
  })
  const markers = computed(() =>
    filteredPlaces.value.filter(hasMapCoordinates).map((p) => ({
      id: p.id,
      latitude: p.lat,
      longitude: p.lng,
      title: p.name,
      callout: {
        content: p.name,
        display: activePlace.value?.id === p.id ? 'ALWAYS' : 'BYCLICK',
        padding: 8,
        borderRadius: 8
      }
    }))
  )
  watch(position, (point) => {
    updateTravelPosition(point)
    if (!point) {
      if (locationStatus.value !== 'locating') following.value = false
      return
    }
    if (following.value) {
      Object.assign(mapCenter, { lat: point.lat, lng: point.lng, scale: 17 })
      nextTick(() => {
        if (mapLocation.value) atlas.value?.focus(mapLocation.value)
      })
    }
  })
  watch(activePlace, (place) => {
    if (hasMapCoordinates(place))
      Object.assign(mapCenter, { lat: place.lat, lng: place.lng, scale: 17 })
  })
  function switchToLocationCampus() {
    const key = otherCampus.value
    if (key) {
      switchCampus(key)
      following.value = true
      nextTick(() => {
        if (mapLocation.value) atlas.value?.focus(mapLocation.value)
      })
    }
  }
  function showOverview() {
    following.value = false
    overlay.value = ''
    atlas.value?.overview()
    Object.assign(mapCenter, CAMPUS_META[campus.value])
  }
  function changeZoom(factor) {
    following.value = false
    if (nativeMap.value)
      mapCenter.scale = Math.min(20, Math.max(5, mapCenter.scale + (factor > 1 ? 1 : -1)))
    else atlas.value?.zoom(factor)
  }
  function locate() {
    overlay.value = ''
    following.value = true
    if (position.value && locationStatus.value === 'tracking' && !locationError.value) {
      if (mapLocation.value) atlas.value?.focus(mapLocation.value)
      Object.assign(mapCenter, { lat: position.value.lat, lng: position.value.lng, scale: 17 })
      return
    }
    startLocation()
  }
  function stopLocation() {
    following.value = false
    stopTracking()
  }

  return {
    position, locationError, locationStatus, stopLocation, locate, mapCenter, overviewPoint,
    mapLocation, otherCampus, locationHeadline, locationDetail, activePlace, markers,
    changeZoom, showOverview, switchToLocationCampus
  }
}
