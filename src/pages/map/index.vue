<template>
  <view
    class="navigation-screen"
    :class="{ 'has-schedule-rail': showSchedule && scheduleCards.length > 0 }"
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
        @select="onPlacePinTap"
        @select-overlay="openSchedulePin"
        @tap-blank="onBlankTap"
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
      v-if="showSchedule && scheduleCards.length"
      class="map-schedule-rail"
    >
      <MapScheduleCard
        v-for="item in scheduleCards"
        :key="item.id"
        :item="item"
        :now="scheduleNow"
        :collapsed="item.id !== activeScheduleId"
        @expand="openSchedulePin(item)"
        @close="activeScheduleId = ''"
        @navigate="navigateScheduleItem(item)"
        @show-place="showSchedulePlace(item)"
        @complete="completeScheduleItem(item)"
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
    <!-- <view class="destination-sheet">
      <MapPlaceBrowser
        :items="dayOccurrences"
        :now="scheduleNow"
        :selected-id="activeScheduleId"
        :day-label="scheduleDayLabel"
        @select="openSchedulePin"
      />
    </view> -->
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
    <MapPlaceActionSheet
      :open="Boolean(pinAction)"
      :place="pinAction?.place || null"
      :coords="pinAction?.coords || null"
      :campus-name="meta.name"
      :position="position"
      :distance="pinDistance"
      :favorited="pinFavorited"
      :anchor="pinAction"
      @close="closePinAction"
      @toggle-favorite="togglePinFavorite"
      @locate="locate"
      @quick-save-ledger="saveQuickLedger"
      @detail-ledger="openLedgerDetail"
      @quick-save-schedule="saveQuickSchedule"
      @detail-schedule="openScheduleDetail"
      @navigate="navigateFromPin"
    />
    <view
      v-if="editorOpen && editorEntry"
      class="pin-editor-layer"
    >
      <ScheduleEditor
        :entry="editorEntry"
        :settings="scheduleSettings"
        :entries="scheduleEntries"
        :mode="editorMode"
        @save="handleScheduleSave"
        @close="editorOpen = false"
        @delete="editorOpen = false"
      />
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
import MapScheduleCard from '@/components/map/MapScheduleCard.vue'
import MapPlaceActionSheet from '@/components/map/MapPlaceActionSheet.vue'
import ScheduleEditor from '@/components/schedule/ScheduleEditor.vue'
import {
  STORAGE_KEYS,
  consumeQuickAction,
  getStorage,
  setStorage,
  removeStorage
} from '@/utils/storage'
import { CAMPUS_META, calcDistanceText } from '@/utils/xmuMapData'
import { hasMapCoordinates, locationOnVectorMap, openPlaceNavigation, nearestPlace, vectorMapToLatLng } from '@/utils/map'
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  getTodayStr,
  isValidDate,
  loadLedgerRecords,
  parseAmount,
  saveLedgerRecords
} from '@/utils/ledger'
import { SHUTTLE_URL } from '@/utils/mapPresentation'
import { useCampusLocation } from '@/composables/useCampusLocation'
import { readStoredCampus, useMapPlaces } from '@/composables/useMapPlaces'
import { useSchedule } from '@/composables/useSchedule'
import { createEntry, findNextOccurrence, kindMeta, occurrenceStatus, occurrencesOn } from '@/utils/schedule'
import { dateKey } from '@/utils/xmuSchedule'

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
  favorites,
  filteredPlaces,
  clearFilters,
  toggleFavorite
} = useMapPlaces()
const {
  entries: scheduleEntries,
  settings: scheduleSettings,
  now: scheduleNow,
  dayLabel: scheduleDayLabel,
  dayOccurrences,
  nextItem: nextScheduleItem,
  reload: reloadSchedule,
  selectDate: selectScheduleDate,
  startClock: startScheduleClock,
  stopClock: stopScheduleClock,
  upsert: upsertSchedule
} = useSchedule()
const atlas = ref(null)
const selectedId = ref(null)
const overlay = ref('')
const labels = ref(true)
const nativeMap = ref(false)
const showSchedule = ref(true)
const pinAction = ref(null)
const editorOpen = ref(false)
const editorEntry = ref(null)
const editorMode = ref('create')
const activeScheduleId = ref('')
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
const SCHEDULE_CARD_LIMIT = 3
const isScheduleCompleted = (item) =>
  Boolean(item?.completed) ||
  (Array.isArray(item?.completedDates) && item.completedDates.includes(item.date))
const byScheduleTime = (a, b) =>
  (a.startMinutes ?? 0) - (b.startMinutes ?? 0) ||
  (a.endMinutes ?? 0) - (b.endMinutes ?? 0)
/** 常态展示距离当前时间最近的几项未完成、未过期日程，再按时间从早到晚排列。 */
const nearbySchedules = computed(() => {
  if (!showSchedule.value) return []
  const now = scheduleNow.value instanceof Date ? scheduleNow.value : new Date(scheduleNow.value)
  return dayOccurrences.value
    .filter((item) => {
      if (isScheduleCompleted(item)) return false
      return occurrenceStatus(item, now).state !== 'ended'
    })
    .map((item) => {
      const status = occurrenceStatus(item, now)
      return {
        item,
        group: status.state === 'ongoing' ? 0 : 1,
        distance: status.state === 'ongoing' ? 0 : status.minutesUntil
      }
    })
    .sort((a, b) => a.group - b.group || a.distance - b.distance)
    .slice(0, SCHEDULE_CARD_LIMIT)
    .map((entry) => entry.item)
    .sort(byScheduleTime)
})
const scheduleCards = computed(() => {
  if (!showSchedule.value) return []
  const list = [...nearbySchedules.value]
  const active = activeSchedule.value
  if (
    active &&
    !isScheduleCompleted(active) &&
    occurrenceStatus(active, scheduleNow.value).state !== 'ended' &&
    !list.some((item) => item.id === active.id)
  ) {
    if (list.length >= SCHEDULE_CARD_LIMIT) list.pop()
    list.push(active)
  }
  return list.sort(byScheduleTime)
})
const distanceTo = (place) =>
  position.value && hasMapCoordinates(place)
    ? calcDistanceText(position.value.lat, position.value.lng, place.lat, place.lng)
    : ''

function openSearch() {
  overlay.value = ''
  pinAction.value = null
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
          if (following.value && mapLocation.value) atlas.value?.focus(mapLocation.value)
          else if (activePlace.value) atlas.value?.focus(activePlace.value)
        })
      })
  )
}
watch(
  [
    activePlace,
    desktop,
    locationHeadline,
    locationDetail,
    () => filteredPlaces.value.length,
    () => dayOccurrences.value.length
  ],
  measureSheet
)

watch([keyword, category], () => {
  clearSelection()
  if (keyword.value) {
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
  selectScheduleDate(dateKey(new Date()))
  startScheduleClock()
  const action = consumeQuickAction('map')
  if (action === 'shuttle') overlay.value = 'shuttle'
  if (action === 'schedule') showSchedule.value = true
  if (action === 'places') {
    category.value = '全部'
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
  following.value = false
}
function clearSelection() {
  selectedId.value = null
  pinAction.value = null
}
/** 用给定锚点（或地点在当前地图上的位置）打开对应地点的操作气泡。 */
function openPlaceBubble(place, anchor = null) {
  if (!place) return
  const point =
    Number.isFinite(place.x) && Number.isFinite(place.y)
      ? { nx: place.x, ny: place.y }
      : null
  pinAction.value = {
    ...(anchor || {}),
    place,
    coords: hasMapCoordinates(place)
      ? { lat: place.lat, lng: place.lng }
      : point
        ? vectorMapToLatLng(point, meta.value.bounds)
        : null
  }
}
function selectPlace(place) {
  if (!place) return
  selectedId.value = place.id
  overlay.value = ''
  following.value = false
  nextTick(() => {
    if (!nativeMap.value) atlas.value?.focus(place)
    const anchor =
      !nativeMap.value && Number.isFinite(place.x) && Number.isFinite(place.y)
        ? atlas.value?.anchorForPoint(place)
        : null
    openPlaceBubble(place, anchor)
  })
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
function completeScheduleItem(item) {
  if (!item) return
  const entry = scheduleEntries.value.find((row) => row.id === item.id)
  if (!entry) return
  const date = item.date || entry.date
  if (!date) return
  const completedDates = [...new Set([...(entry.completedDates || []), date])]
  const result = upsertSchedule({ ...entry, completedDates, updatedAt: Date.now() })
  if (!result.ok) {
    uni.showToast({ title: result.errors?.[0] || '标记失败', icon: 'none' })
    return
  }
  activeScheduleId.value = ''
  uni.showToast({ title: '已标记完成', icon: 'success' })
  reloadSchedule()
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
function closePinAction() {
  pinAction.value = null
  selectedId.value = null
  activeScheduleId.value = ''
}
/** 点击地图空白处：匹配最近地点，弹出"收藏 / 记账 / 日程 / 导航"操作层。 */
function onBlankTap(payload) {
  // 打开日程卡时点击空白处只关闭日程卡，不弹出气泡
  if (activeScheduleId.value) {
    activeScheduleId.value = ''
    selectedId.value = null
    pinAction.value = null
    return
  }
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
  if (!place) return
  selectedId.value = place.id
  following.value = false
  pinAction.value = {
    ...anchor,
    place,
    coords: hasMapCoordinates(place)
      ? { lat: place.lat, lng: place.lng }
      : vectorMapToLatLng({ nx: place.x, ny: place.y }, meta.value.bounds)
  }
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
  openPlaceNavigation(destination, position.value)
}

function pinPlaceSnapshot(action) {
  const place = action.place
  return {
    placeId: place?.id ?? null,
    name: place?.name || '此处',
    campus: campus.value,
    lat: Number.isFinite(action.coords?.lat) ? action.coords.lat : (place?.lat ?? null),
    lng: Number.isFinite(action.coords?.lng) ? action.coords.lng : (place?.lng ?? null)
  }
}

function normalizeLedgerDraft(payload = {}) {
  const type = payload.type === 'income' ? 'income' : 'expense'
  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  return {
    type,
    category: categories.includes(payload.category) ? payload.category : categories[0],
    amount: String(payload.amount ?? '').trim(),
    date: isValidDate(payload.date) ? payload.date : getTodayStr(),
    note: String(payload.note || '').trim()
  }
}

function saveQuickLedger(payload) {
  const action = pinAction.value
  if (!action) return
  const amount = parseAmount(payload?.amount)
  if (amount === null) {
    uni.showToast({ title: '金额须大于 0，最多两位小数', icon: 'none' })
    return
  }
  const draft = normalizeLedgerDraft(payload)
  const place = pinPlaceSnapshot(action)
  const record = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ...draft,
    amount,
    place,
    createdAt: Date.now()
  }
  if (!saveLedgerRecords([record, ...loadLedgerRecords()])) {
    uni.showToast({ title: '保存失败，请检查设备存储后重试', icon: 'none' })
    return
  }
  pinAction.value = null
  uni.showToast({ title: '已记账', icon: 'success' })
}

function openLedgerDetail(payload) {
  const action = pinAction.value
  if (!action) return
  const draftForm = normalizeLedgerDraft(payload)
  const place = pinPlaceSnapshot(action)
  const draft = {
    ...draftForm,
    placeId: place.placeId,
    placeName: place.name,
    campus: place.campus,
    lat: place.lat,
    lng: place.lng,
    createdAt: Date.now()
  }
  if (!setStorage(STORAGE_KEYS.LEDGER_DRAFT, draft)) {
    uni.showToast({ title: '暂存失败，请重试', icon: 'none' })
    return
  }
  pinAction.value = null
  if (!setStorage(STORAGE_KEYS.QUICK_ACTION, 'record')) {
    removeStorage(STORAGE_KEYS.LEDGER_DRAFT)
    uni.showToast({ title: '跳转失败，请重试', icon: 'none' })
    return
  }
  uni.switchTab({
    url: '/pages/ledger/index',
    fail: () => {
      removeStorage(STORAGE_KEYS.QUICK_ACTION)
      uni.showToast({ title: '页面打开失败，请重试', icon: 'none' })
    }
  })
}

function quickScheduleEntry(action, payload = {}) {
  const place = action.place
  return createEntry('event', {
    title: String(payload.title ?? '').trim() || place?.name || '',
    locationText: place?.name || '',
    date: isValidDate(payload.date) ? payload.date : getTodayStr(),
    startTime: payload.startTime || '09:00',
    endTime: payload.endTime || '10:00',
    note: place ? `地图选点：${place.name}` : '地图选点'
  })
}

function saveQuickSchedule(payload) {
  const action = pinAction.value
  if (!action) return
  const result = upsertSchedule(quickScheduleEntry(action, payload))
  if (!result.ok) {
    uni.showToast({ title: result.errors?.[0] || '保存失败', icon: 'none' })
    return
  }
  pinAction.value = null
  uni.showToast({ title: '已添加日程', icon: 'success' })
  if (result.entry?.date) selectScheduleDate(result.entry.date)
  reloadSchedule()
}

function openScheduleDetail(payload) {
  const action = pinAction.value
  if (!action) return
  editorEntry.value = quickScheduleEntry(action, payload)
  editorMode.value = 'create'
  editorOpen.value = true
  pinAction.value = null
}

function handleScheduleSave(entry) {
  const result = upsertSchedule(entry)
  if (!result.ok) {
    uni.showToast({ title: result.errors?.[0] || '保存失败', icon: 'none' })
    return
  }
  editorOpen.value = false
  uni.showToast({ title: '已添加日程', icon: 'success' })
  if (result.entry?.date) selectScheduleDate(result.entry.date)
  reloadSchedule()
}

function copyShuttleLink() {
  uni.setClipboardData({
    data: SHUTTLE_URL,
    fail: () => uni.showToast({ title: '复制失败，请重试', icon: 'none' })
  })
}
</script>
<style scoped lang="scss" src="./map.scss"></style>
