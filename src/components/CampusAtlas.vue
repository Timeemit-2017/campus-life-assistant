<template>
  <view class="atlas">
    <view
      :id="viewportId"
      class="atlas-viewport"
      :class="{ 'is-overview': scale < 2 }"
      role="region"
      :aria-label="meta.name + '可缩放校园地图'"
      tabindex="0"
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
          v-for="pin in visiblePins"
          :key="pin.id"
          class="plain-button atlas-pin"
          data-pin="1"
          :class="{ 'is-active': pin.id === selectedId, 'has-label': Boolean(pin.label) }"
          :style="{
            left: pin.x * 100 + '%',
            top: pin.y * 100 + '%',
            color: colors[pin.cat] || '#4f6d85'
          }"
          :aria-label="'查看' + pin.name"
          :aria-pressed="pin.id === selectedId"
          @tap.stop="selectPin(pin)"
        >
          <view class="atlas-dot" />
          <text
            v-if="pin.label"
            class="atlas-label"
            :style="{
              left: pin.label.dx + 15 + 'px',
              top: pin.label.dy + 15 + 'px',
              width: pin.label.w + 'px'
            }"
          >
            {{ pin.name }}
          </text>
        </button>
        <button
          v-for="pin in overlayPins"
          :key="'schedule-' + pin.id"
          class="plain-button atlas-overlay-pin"
          data-overlay-pin="1"
          :class="['is-' + pin.kind, { 'is-active': pin.id === selectedOverlayId, 'is-ongoing': pin.ongoing }]"
          :style="{ left: pin.x * 100 + '%', top: pin.y * 100 + '%', color: pin.color }"
          :aria-label="pin.title + ' ' + (pin.timeText || '')"
          @tap.stop="onOverlayTap(pin)"
        >
          <view class="atlas-overlay-pin__body">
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
        v-if="imageError"
        class="atlas-error"
      >
        底图加载失败，请重新进入此页
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { projectPlaces } from '@/utils/map'
import { layoutMapLabels, locationLabelLayout } from '@/utils/mapLabels'
import { PLACE_COLORS as colors } from '@/utils/mapPresentation'
import { useAtlasViewport } from '@/composables/useAtlasViewport'

const props = defineProps({
  meta: { type: Object, required: true },
  places: { type: Array, default: () => [] },
  selectedId: { type: Number, default: null },
  focusSelection: Boolean,
  showLabels: { type: Boolean, default: true },
  geoPoint: { type: Object, default: null },
  following: Boolean,
  initialPoint: { type: Object, default: null },
  insets: { type: Object, default: () => ({ left: 0, right: 0, top: 0, bottom: 0 }) },
  overlayPins: { type: Array, default: () => [] },
  selectedOverlayId: { type: String, default: '' }
})
const emit = defineEmits(['select', 'interact', 'zoom-change', 'select-overlay', 'tap-blank'])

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
  touchStart,
  touchMove,
  endDrag,
  selectPin,
  takeMoved
} = useAtlasViewport(props, emit)
const imageError = ref(false)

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
  const points = projectPlaces(props.places)
    .map((place) => {
      const point = screenPoint(place)
      return { ...place, screenX: point.x, screenY: point.y }
    })
    .filter(
      (place) =>
        place.screenX >= -20 &&
        place.screenX <= width.value + 20 &&
        place.screenY >= -20 &&
        place.screenY <= height.value + 20
    )
  return layoutMapLabels(points, {
    width: width.value,
    height: height.value,
    insets: props.insets,
    selectedId: props.selectedId,
    showLabels: props.showLabels,
    scale: scale.value,
    total: props.places.length,
    location: props.geoPoint ? screenPoint(props.geoPoint) : null
  }).reverse()
})

watch(
  () => props.meta,
  () => {
    imageError.value = false
  }
)
function onOverlayTap(pin) {
  if (!takeMoved()) emit('select-overlay', pin)
}
defineExpose({ focus, zoom, overview, fitPoints, anchorForPoint })
</script>

<style scoped lang="scss" src="./CampusAtlas.scss"></style>
