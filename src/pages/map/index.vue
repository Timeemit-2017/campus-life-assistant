<template>
  <view
    class="navigation-screen"
    :class="{ 'sheet-expanded': expanded }"
  >
    <view class="map-stage">
      <CampusAtlas
        v-show="!nativeMap"
        ref="atlas"
        :meta="meta"
        :places="filteredPlaces"
        :selected-id="activePlace?.id"
        :show-labels="labels"
        :focus-selection="Boolean(selectedId)"
        :geo-point="mapLocation"
        :following="following"
        :insets="insets"
        :initial-point="overviewPoint"
        :overlay-pins="schedulePins"
        :selected-overlay-id="activeScheduleId"
        @select="selectPlace"
        @select-overlay="openSchedulePin"
        @interact="following = false"
        @zoom-change="zoomLevel = $event"
      />
      <!-- #ifndef H5 -->
      <map
        v-if="nativeMap"
        class="native-map"
        :latitude="mapCenter.lat"
        :longitude="mapCenter.lng"
        :scale="mapCenter.scale"
        :markers="markers"
        :show-location="Boolean(position)"
        @markertap="onMarkerTap"
      />
      <!-- #endif -->
    </view>
    <MapOverlayControls
      v-model:keyword="keyword"
      v-model:labels="labels"
      v-model:native-map="nativeMap"
      :overlay="overlay"
      :campus="campus"
      :meta="meta"
      :campus-counts="campusCounts"
      :category="category"
      :zoom-level="zoomLevel"
      :position="position"
      :location-status="locationStatus"
      :following="following"
      @toggle-overlay="toggleOverlay"
      @close-overlay="overlay = ''"
      @focus-search="openSearch"
      @select-campus="switchCampus"
      @select-category="setCategory"
      @overview="showOverview"
      @zoom="changeZoom"
      @locate="locate"
      @copy-shuttle="copyShuttleLink"
      @toggle-schedule="toggleSchedule"
    />
    <view
      v-if="activeSchedule"
      class="map-schedule-slot"
    >
      <MapScheduleCard
        :item="activeSchedule"
        :now="scheduleNow"
        @close="activeScheduleId = ''"
        @navigate="navigateScheduleItem(activeSchedule)"
        @show-place="showSchedulePlace(activeSchedule)"
      />
    </view>
    <view
      v-if="!activeSchedule && (locationStatus === 'locating' || locationError || position)"
      class="location-status"
      :class="{ 'has-error': locationError }"
      role="status"
      aria-live="polite"
    >
      <view class="location-status__line">
        <view class="status-dot" />
        <text>{{ locationHeadline }}</text>
        <MapButton
          v-if="position"
          label="停止定位"
          @activate="stopLocation"
        >
          停止
        </MapButton>
      </view>
      <text
        v-if="position"
        class="location-status__detail"
      >
        {{ locationDetail }}
      </text>
      <MapButton
        v-if="otherCampus"
        class="location-link"
        @activate="switchToLocationCampus"
      >
        切换到{{ CAMPUS_META[otherCampus].name }} →
      </MapButton>
      <MapButton
        v-if="locationError"
        class="location-link"
        @activate="locate"
      >
        重新定位
      </MapButton>
    </view>
    <view
      class="destination-sheet"
      :class="{ 'is-detail': panel === 'detail', 'is-route': panel === 'route' }"
    >
      <MapButton
        class="sheet-grip"
        :label="expanded ? '收起地点面板' : '展开地点面板'"
        @activate="expanded = !expanded"
      >
        <view />
      </MapButton>
      <MapRoutePanel
        v-if="panel === 'route' && activePlace"
        :place="activePlace"
        :position="position"
        :distance="distanceTo(activePlace)"
        @back="panel = 'detail'"
        @locate="locate"
        @navigate="navigateTo"
      />
      <MapPlaceDetails
        v-else-if="panel === 'detail' && activePlace"
        v-model:aliases="aliases"
        :place="activePlace"
        :position="position"
        :distance="distanceTo(activePlace)"
        :favorite="favorites.includes(activePlace.id)"
        @close="closeDetail"
        @favorite="toggleFavorite"
        @route="openRoute"
      />
      <MapPlaceBrowser
        v-else
        v-model:expanded="expanded"
        v-model:zone="zone"
        :places="filteredPlaces"
        :title="resultTitle"
        :selected-id="selectedId"
        :category="category"
        :keyword="keyword"
        :zones="zones"
        :favorites="favorites"
        :position="position"
        @select="selectPlace"
        @reset="resetFilters"
      />
    </view>
    <view class="map-attribution">
      <text>厦大校园矢量图</text>
      <!-- #ifdef H5 -->
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
      >
        © OpenStreetMap contributors
      </a>
      <a
        :href="meta.source.url"
        target="_blank"
        rel="noopener noreferrer"
      >
        厦大楼栋资料
      </a>
      <!-- #endif -->
      <!-- #ifndef H5 -->
      <text>© OpenStreetMap contributors</text>
      <!-- #endif -->
    </view>
    <AppTabBar current="map" />
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import AppTabBar from '@/components/AppTabBar.vue'
import CampusAtlas from '@/components/CampusAtlas.vue'
import MapButton from '@/components/MapButton.vue'
import MapOverlayControls from '@/components/map/MapOverlayControls.vue'
import MapPlaceBrowser from '@/components/map/MapPlaceBrowser.vue'
import MapPlaceDetails from '@/components/map/MapPlaceDetails.vue'
import MapRoutePanel from '@/components/map/MapRoutePanel.vue'
import MapScheduleCard from '@/components/map/MapScheduleCard.vue'
import {
  STORAGE_KEYS,
  consumeQuickAction,
  getStorage,
  setStorage,
  removeStorage
} from '@/utils/storage'
import { CAMPUS_META, calcDistanceText } from '@/utils/xmuMapData'
import { hasMapCoordinates, locationOnVectorMap, openPlaceNavigation } from '@/utils/map'
import { SHUTTLE_URL } from '@/utils/mapPresentation'
import { useCampusLocation } from '@/composables/useCampusLocation'
import { readStoredCampus, useMapPlaces } from '@/composables/useMapPlaces'
import { useSchedule } from '@/composables/useSchedule'
import { findNextOccurrence, kindMeta, occurrenceStatus, occurrencesOn } from '@/utils/schedule'

const {
  position,
  status: locationStatus,
  error: locationError,
  start: startLocation,
  stop: stopTracking
} = useCampusLocation()
const {
  campus,
  meta,
  campusCounts,
  campusPlaces,
  keyword,
  category,
  zone,
  zones,
  favorites,
  filteredPlaces,
  resultTitle,
  clearFilters,
  toggleFavorite
} = useMapPlaces()
const {
  entries: scheduleEntries,
  settings: scheduleSettings,
  now: scheduleNow,
  dayOccurrences,
  nextItem: nextScheduleItem,
  reload: reloadSchedule,
  selectDate: selectScheduleDate,
  startClock: startScheduleClock,
  stopClock: stopScheduleClock
} = useSchedule()
const atlas = ref(null)
const selectedId = ref(null)
const overlay = ref('')
const labels = ref(true)
const nativeMap = ref(false)
const showSchedule = ref(true)
const activeScheduleId = ref('')
const aliases = ref(false)
const expanded = ref(false)
const panel = ref('browser')
const following = ref(false)
const zoomLevel = ref(1.65)
const desktop = ref(uni.getSystemInfoSync().windowWidth >= 900)
const sheetInset = ref(190)
const topInset = ref(145)
const mapCenter = reactive({ ...meta.value })
const activePlace = computed(
  () => campusPlaces.value.find((p) => p.id === selectedId.value) || null
)
const overviewPoint = computed(() =>
  locationOnVectorMap({ lat: meta.value.lat, lng: meta.value.lng }, meta.value.bounds)
)
const insets = computed(() =>
  desktop.value
    ? { left: 390, right: 80, top: 100, bottom: 50 }
    : { left: 16, right: 60, top: topInset.value, bottom: sheetInset.value }
)
const mapLocation = computed(() => locationOnVectorMap(position.value, meta.value.bounds))
const otherCampus = computed(() => {
  if (!position.value || mapLocation.value) return null
  const key = campus.value === 'siming' ? 'xiangan' : 'siming'
  return locationOnVectorMap(position.value, CAMPUS_META[key].bounds) ? key : null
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
const schedulePins = computed(() => {
  if (!showSchedule.value) return []
  return dayOccurrences.value
    .filter(
      (item) =>
        item.place &&
        item.place.campus === campus.value &&
        Number.isFinite(item.place.x) &&
        Number.isFinite(item.place.y)
    )
    .map((item) => {
      const status = occurrenceStatus(item, scheduleNow.value)
      return {
        id: item.id,
        kind: item.kind,
        x: item.place.x,
        y: item.place.y,
        title: item.title,
        timeText: item.timeText,
        short: item.kind === 'class' ? `${item.startPeriod}-${item.endPeriod}` : item.startTime,
        color: kindMeta(item.kind).color,
        ongoing: status.state === 'ongoing',
        showLabel: item.id === activeScheduleId.value
      }
    })
})
const activeSchedule = computed(
  () => dayOccurrences.value.find((item) => item.id === activeScheduleId.value) || null
)
const distanceTo = (place) =>
  position.value && hasMapCoordinates(place)
    ? calcDistanceText(position.value.lat, position.value.lng, place.lat, place.lng)
    : ''

function openSearch() {
  panel.value = 'browser'
  expanded.value = true
}

function toggleOverlay(name) {
  overlay.value = overlay.value === name ? '' : name
}

function measureSheet() {
  if (desktop.value) return
  nextTick(() =>
    uni
      .createSelectorQuery()
      .select('.navigation-screen')
      .boundingClientRect()
      .select('.destination-sheet')
      .boundingClientRect()
      .select('.location-status')
      .boundingClientRect()
      .exec(([screen, sheet, locationCard]) => {
        if (!screen || !sheet) return
        const bottom = Math.ceil(screen.bottom - sheet.top + 12)
        const top = Math.max(
          145,
          locationCard ? Math.ceil(locationCard.bottom - screen.top + 10) : 0
        )
        if (bottom === sheetInset.value && top === topInset.value) return
        sheetInset.value = bottom
        topInset.value = top
        nextTick(() => {
          if (panel.value === 'route')
            atlas.value?.fitPoints([activePlace.value, mapLocation.value])
          else if (following.value && mapLocation.value) atlas.value?.focus(mapLocation.value)
          else if (activePlace.value) atlas.value?.focus(activePlace.value)
        })
      })
  )
}
watch(
  [
    panel,
    expanded,
    activePlace,
    aliases,
    desktop,
    locationHeadline,
    locationDetail,
    () => filteredPlaces.value.length
  ],
  measureSheet
)

watch([keyword, category, zone], () => {
  clearSelection()
  if (keyword.value) {
    expanded.value = true
    nextTick(() => {
      const place = filteredPlaces.value[0]
      if (place) {
        selectedId.value = place.id
        following.value = false
        atlas.value?.focus(place)
      }
    })
  }
})
watch(position, (point) => {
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
watch(nativeMap, (enabled) => {
  if (enabled && showSchedule.value)
    uni.showToast({ title: '道路地图暂不显示日程图层，切回校园详图可见', icon: 'none' })
})
onShow(() => {
  // #ifdef H5
  document.documentElement.classList.add('campus-map-open')
  // #endif
  const savedCampus = readStoredCampus()
  if (savedCampus !== campus.value) applyCampus(savedCampus)
  reloadSchedule()
  startScheduleClock()
  const action = consumeQuickAction('map')
  if (action === 'shuttle') overlay.value = 'shuttle'
  if (action === 'schedule') showSchedule.value = true
  if (action === 'places') {
    category.value = '全部'
    zone.value = '全部片区'
    keyword.value = String(getStorage(STORAGE_KEYS.MAP_SEARCH, ''))
    removeStorage(STORAGE_KEYS.MAP_SEARCH)
    nextTick(() => {
      const place = filteredPlaces.value[0]
      if (place) selectPlace(place)
    })
  }
  if (action === 'nextclass') {
    const focusId = String(getStorage(STORAGE_KEYS.SCHEDULE_FOCUS, ''))
    removeStorage(STORAGE_KEYS.SCHEDULE_FOCUS)
    const entry = focusId
      ? scheduleEntries.value.find((row) => row.id === focusId)
      : null
    let item = entry
      ? findNextOccurrence([entry], scheduleSettings.value, new Date())
      : null
    if (!item && entry?.date)
      item = occurrencesOn(entry.date, [entry], scheduleSettings.value)[0] || null
    if (!item) item = nextScheduleItem.value
    if (item) focusScheduleItem(item)
    else uni.showToast({ title: '暂无未结束的日程', icon: 'none' })
  }
})
onHide(() => {
  stopLocation()
  stopScheduleClock()
  overlay.value = ''
  releaseViewport()
})
onUnmounted(() => {
  stopLocation()
  stopScheduleClock()
  uni.offWindowResize(onResize)
  releaseViewport()
})
onMounted(() => {
  uni.onWindowResize(onResize)
  measureSheet()
  // #ifdef H5
  document.documentElement.classList.add('campus-map-open')
  // #endif
})
function onResize(e) {
  desktop.value = e.size.windowWidth >= 900
  measureSheet()
}
function releaseViewport() {
  // #ifdef H5
  document.documentElement.classList.remove('campus-map-open')
  // #endif
}
function applyCampus(key) {
  campus.value = key
  Object.assign(mapCenter, CAMPUS_META[key])
  clearFilters()
  clearSelection()
  expanded.value = false
  following.value = false
  activeScheduleId.value = ''
}
function switchCampus(key) {
  overlay.value = ''
  if (key === campus.value) return
  if (!setStorage(STORAGE_KEYS.MAP_CAMPUS, key))
    return uni.showToast({ title: '校区保存失败，请重试', icon: 'none' })
  applyCampus(key)
}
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
function setCategory(cat) {
  category.value = category.value === cat ? '全部' : cat
  overlay.value = ''
  expanded.value = true
  following.value = false
}
function resetFilters() {
  clearFilters()
  clearSelection()
  showOverview()
}
function clearSelection() {
  selectedId.value = null
  panel.value = 'browser'
  aliases.value = false
}
function selectPlace(place) {
  selectedId.value = place.id
  panel.value = 'detail'
  expanded.value = false
  aliases.value = false
  overlay.value = ''
  following.value = false
  nextTick(() => atlas.value?.focus(place))
}
function closeDetail() {
  clearSelection()
  expanded.value = Boolean(keyword.value)
}
function openRoute() {
  panel.value = 'route'
  expanded.value = false
  following.value = false
  nextTick(() => atlas.value?.fitPoints([activePlace.value, mapLocation.value]))
}
function showOverview() {
  following.value = false
  overlay.value = ''
  atlas.value?.overview()
  Object.assign(mapCenter, CAMPUS_META[campus.value])
}
function toggleSchedule() {
  showSchedule.value = !showSchedule.value
  if (!showSchedule.value) {
    activeScheduleId.value = ''
    overlay.value = ''
  }
}
function openSchedulePin(pin) {
  const item = dayOccurrences.value.find((entry) => entry.id === pin.id)
  if (!item) return
  activeScheduleId.value = item.id
  overlay.value = ''
  following.value = false
  if (item.place) nextTick(() => atlas.value?.focus(item.place))
}
function focusScheduleItem(item) {
  if (!item) return
  showSchedule.value = true
  selectScheduleDate(item.date)
  if (item.place?.campus && item.place.campus !== campus.value) switchCampus(item.place.campus)
  activeScheduleId.value = item.id
  following.value = false
  if (item.place) nextTick(() => atlas.value?.focus(item.place))
}
function showSchedulePlace(item) {
  if (!item?.place) return
  activeScheduleId.value = ''
  if (item.place.campus && item.place.campus !== campus.value) switchCampus(item.place.campus)
  nextTick(() => selectPlace(item.place))
}
function navigateScheduleItem(item) {
  if (!item?.place) {
    uni.showToast({ title: '该日程未匹配到校园地点', icon: 'none' })
    return
  }
  openPlaceNavigation(item.place, position.value)
}
function changeZoom(factor) {
  following.value = false
  if (nativeMap.value)
    mapCenter.scale = Math.min(20, Math.max(5, mapCenter.scale + (factor > 1 ? 1 : -1)))
  else atlas.value?.zoom(factor)
}
function onMarkerTap(e) {
  const place = campusPlaces.value.find((p) => p.id === Number(e.detail?.markerId))
  if (place) selectPlace(place)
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
function navigateTo(place) {
  if (!hasMapCoordinates(place))
    return uni.setClipboardData({ data: `厦门大学${meta.value.name} ${place.name}` })
  uni.openLocation({
    latitude: place.lat,
    longitude: place.lng,
    name: `厦门大学·${place.name}`,
    address: meta.value.name,
    fail: () => uni.showToast({ title: '地图打开失败，请检查地图权限', icon: 'none' })
  })
}
function copyShuttleLink() {
  uni.setClipboardData({
    data: SHUTTLE_URL,
    fail: () => uni.showToast({ title: '复制失败，请重试', icon: 'none' })
  })
}
</script>
<style scoped lang="scss" src="./map.scss"></style>
