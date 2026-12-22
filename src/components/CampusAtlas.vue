<template>
  <view class="atlas">
    <view
      :id="viewportId"
      class="atlas-viewport"
      role="region"
      :aria-label="meta.name + '可缩放校园地图'"
      tabindex="0"
      @tap="tapBlank"
      @longpress="longPressBlank"
      @touchstart="touchStart"
      @touchmove.stop.prevent="touchMove"
      @touchend="endDrag"
      @touchcancel="endDrag"
    >
      <view
        class="atlas-sheet"
        :style="sheetStyle"
      >
        <image
          class="atlas-image"
          :src="meta.image"
          mode="scaleToFill"
          :draggable="false"
          @load="imageError = false"
          @error="imageError = true"
        />
        <button
          v-for="cell in heatCells"
          :key="cell.id"
          class="plain-button heat-cell"
          :style="{ left: cell.x * 100 + '%', top: cell.y * 100 + '%', width: cell.size * 100 + '%', height: cell.size * 100 + '%', background: cell.color }"
          :aria-label="'消费格网：' + cell.names.join('、') + '，' + cell.count + '笔，' + cell.amount.toFixed(2) + '元'"
          @tap.stop="handleTap('select-cell', cell)"
        >
          <text class="atlas-label">{{ heatMetric === 'count' ? cell.count + '笔' : '¥' + cell.amount.toFixed(2) }}</text>
        </button>
        <view
          v-for="(segment, index) in segments" :key="'route-' + index"
          class="route-line" :class="{ connector: segment.connector }" :style="segment.style"
        />
        <template v-if="route.length">
          <view class="route-marker" :style="markerStyle(route[0])">起</view>
          <view class="route-marker is-end" :style="markerStyle(route[route.length - 1])">终</view>
        </template>
        <button
          v-for="group in bills"
          :key="'bill-' + group.id"
          class="plain-button bill-pin"
          :class="{ 'is-active': group.id === selectedId }"
          :style="{ left: group.x * 100 + '%', top: group.y * 100 + '%', background: getCategoryMeta(group.billCategory).color }"
          :aria-label="group.name + '，' + group.count + '笔账单，' + group.amount.toFixed(2) + '元'"
          @tap.stop="handleTap('select', group)"
        >
          <MapIcon :name="BILL_ICONS[group.billCategory] || 'wallet'" color="#fff" :size="16" />
          <text class="bill-pin__category">{{ group.members ? group.name : group.billCategory }}</text>
          <text>¥{{ group.amount.toFixed(2) }} · {{ group.count }}笔</text>
        </button>
        <button
          v-for="pin in visiblePins"
          :key="pin.id"
          class="plain-button atlas-pin"
          data-pin="1"
          :class="{ 'is-active': pin.id === selectedId, 'is-major': pin.prominent }"
          :style="{
            left: pin.x * 100 + '%',
            top: pin.y * 100 + '%',
            color: colors[pin.cat] || '#4f6d85'
          }"
          :aria-label="'查看' + pin.name"
          :aria-pressed="pin.id === selectedId"
          @tap.stop="handleTap('select', pin)"
          @longpress.stop="longPressPin(pin)"
        >
          <view class="atlas-dot">
            <MapIcon
              v-if="pin.prominent"
              :name="pin.name.endsWith('图书馆') ? 'book' : icons[pin.cat]"
              :size="15"
              color="#fff"
            />
          </view>
          <view
            v-if="pin.label"
            class="atlas-label"
            :style="{
              left: pin.label.dx + 15 + 'px',
              top: pin.label.dy + 15 + 'px',
              width: pin.label.w + 'px'
            }"
          >
            <text class="atlas-label__text">{{ pin.name }}</text>
          </view>
        </button>
        <button
          v-for="pin in schedule"
          :key="'schedule-' + pin.id"
          class="plain-button atlas-overlay-pin"
          data-overlay-pin="1"
          :class="['is-' + pin.kind, { 'is-active': pin.id === selectedOverlayId, 'is-ongoing': pin.ongoing }]"
          :style="{ left: pin.x * 100 + '%', top: pin.y * 100 + '%', marginTop: (pin.dy || 0) + 'px', color: pin.color }"
          :aria-label="pin.title + ' ' + (pin.timeText || '')"
          @tap.stop="handleTap('select-overlay', pin)"
        >
          <view class="atlas-overlay-pin__body">
            <MapIcon :name="pin.icon || scheduleIcons[pin.kind]" :size="14" color="#fff" />
            <text class="atlas-overlay-pin__short">{{ pin.short }}</text>
          </view>
          <text
            v-if="pin.showLabel"
            class="atlas-overlay-pin__label"
          >
            {{ pin.title }}
          </text>
        </button>
        <view
          v-if="geoPoint"
          class="user-location"
          :style="userStyle"
          aria-label="我的位置"
        >
          <view
            v-if="Number.isFinite(geoPoint.accuracyX) && Number.isFinite(geoPoint.accuracyY)"
            class="accuracy-ring"
            :style="accuracyStyle"
          />
          <view
            v-if="Number.isFinite(geoPoint.heading)"
            class="heading-beam"
            :style="{ transform: 'translate(-50%, -100%) rotate(' + geoPoint.heading + 'deg)' }"
          />
          <view class="location-halo" />
          <view class="location-dot" />
          <text
            class="location-label"
            :style="{ left: locationLabel.dx + 'px', top: locationLabel.dy + 'px' }"
          >
            我的位置
          </text>
        </view>
      </view>
      <view
        v-if="!imageError"
        class="map-scale"
        :style="{ width: ruler.pixels + 'px', bottom: Math.max(24, insets.bottom) + 'px' }"
      >
        <text class="atlas-label">{{ ruler.meters }} 米</text>
      </view>
      <view
        v-else
        class="atlas-error"
      >
        底图加载失败，请重新进入此页
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import MapIcon from './MapIcon.vue'
import { distanceScale, projectPlaces } from '@/utils/map'
import { MAX_LABEL_WIDTH, layoutMapLabels, locationLabelLayout } from '@/utils/mapLabels'
import { BILL_ICONS, PLACE_COLORS as colors, PLACE_ICONS as icons } from '@/utils/mapPresentation'
import { useAtlasViewport } from '@/composables/useAtlasViewport'
import { getCategoryMeta } from '@/utils/ledger'
import { billMarkers, scheduleMarkers } from '@/utils/mapLayers'

const props = defineProps({
  meta: { type: Object, required: true },
  places: { type: Array, default: () => [] },
  billGroups: { type: Array, default: () => [] },
  heatCells: { type: Array, default: () => [] },
  route: { type: Array, default: () => [] },
  heatMetric: { type: String, default: 'amount' },
  selectedId: { type: [Number, String], default: null },
  focusSelection: Boolean,
  filtered: Boolean,
  showLabels: { type: Boolean, default: true },
  geoPoint: { type: Object, default: null },
  following: Boolean,
  initialPoint: { type: Object, default: null },
  insets: { type: Object, default: () => ({ left: 0, right: 0, top: 0, bottom: 0 }) },
  overlayPins: { type: Array, default: () => [] },
  selectedOverlayId: { type: String, default: '' }
})
const emit = defineEmits([
  'select', 'select-cell', 'select-overlay', 'tap-blank', 'longpress', 'interact', 'zoom-change',
  'viewport-ready', 'nearby'
])

const {
  viewportId,
  width,
  height,
  scale,
  offset,
  baseWidth,
  baseHeight,
  sheetStyle,
  focus,
  zoom,
  overview,
  fitPoints,
  anchorForPoint,
  tapBlank,
  longPressBlank,
  touchStart,
  touchMove,
  endDrag,
  handleTap,
  longPressPin
} = useAtlasViewport(props, emit)
const imageError = ref(false)
function markerStyle(point) {
  return { left: point.x * 100 + '%', top: point.y * 100 + '%' }
}
const segments = computed(() => props.route.slice(1).map((point, i) => {
  const start = props.route[i]
  const dx = (point.x - start.x) * baseWidth.value * scale.value
  const dy = (point.y - start.y) * baseHeight.value * scale.value
  return {
    connector: i === 0 || i === props.route.length - 2,
    style: {
      left: start.x * 100 + '%', top: start.y * 100 + '%',
      width: Math.hypot(dx, dy) + 'px', transform: 'rotate(' + Math.atan2(dy, dx) + 'rad)'
    }
  }
}))
const bills = computed(() => billMarkers(
  props.billGroups, baseWidth.value * scale.value, baseHeight.value * scale.value, props.selectedId
))
const schedule = computed(() => scheduleMarkers(
  props.overlayPins, baseWidth.value * scale.value, baseHeight.value * scale.value, scale.value
))
const scheduleIcons = { class: 'book', event: 'calendar', exam: 'flag' }
const ruler = computed(() => distanceScale(props.meta.bounds, baseWidth.value * scale.value))
const projectedPlaces = computed(() => projectPlaces(props.places))

const userStyle = computed(() => ({
  left: props.geoPoint.x * 100 + '%',
  top: props.geoPoint.y * 100 + '%'
}))
const locationLabel = computed(() =>
  locationLabelLayout(
    {
      x: offset.value.x + props.geoPoint.x * baseWidth.value * scale.value,
      y: offset.value.y + props.geoPoint.y * baseHeight.value * scale.value
    },
    { width: width.value, insets: props.insets }
  )
)
const accuracyStyle = computed(() => ({
  width: Math.max(24, (props.geoPoint.accuracyX || 0) * baseWidth.value * scale.value * 2) + 'px',
  height: Math.max(24, (props.geoPoint.accuracyY || 0) * baseHeight.value * scale.value * 2) + 'px'
}))
const visiblePins = computed(() => {
  const scaledWidth = baseWidth.value * scale.value
  const scaledHeight = baseHeight.value * scale.value
  const screenPoint = (point) => ({
    x: offset.value.x + point.x * scaledWidth,
    y: offset.value.y + point.y * scaledHeight
  })
  const points = projectedPlaces.value
    .map((place) => {
      const point = screenPoint(place)
      return { ...place, screenX: point.x, screenY: point.y }
    })
    .filter(
      (place) =>
        place.screenX >= -MAX_LABEL_WIDTH - 20 &&
        place.screenX <= width.value + MAX_LABEL_WIDTH + 20 &&
        place.screenY >= -44 &&
        place.screenY <= height.value + 44
    )
  return layoutMapLabels(points, {
    width: width.value,
    height: height.value,
    insets: props.insets,
    selectedId: props.selectedId,
    showLabels: props.showLabels,
    scale: scale.value,
    filtered: props.filtered,
    overlays: schedule.value.map(pin => {
      const point = screenPoint(pin)
      return { x: point.x, y: point.y + (pin.dy || 0), showLabel: pin.showLabel }
    }),
    location: props.geoPoint ? screenPoint(props.geoPoint) : null
  }).reverse()
})

watch(
  () => props.meta,
  () => {
    imageError.value = false
  }
)
defineExpose({ focus, zoom, overview, fitPoints, anchorForPoint })
</script>

<style scoped lang="scss" src="./CampusAtlas.scss"></style>
