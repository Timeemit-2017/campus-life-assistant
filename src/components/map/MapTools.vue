<template>
  <view class="map-controls">
    <view class="map-tools">
      <MapButton
        class="tool-button overview-button"
        icon="compass"
        label="查看全校地图"
        @activate="$emit('overview')"
      />
      <MapButton
        class="tool-button layer-button"
        icon="layers"
        label="地图图层"
        vertical
        :active="layersOpen"
        @activate="$emit('toggle-layers')"
      >
        <text>图层</text>
      </MapButton>
      <view class="zoom-stack">
        <MapButton
          class="tool-button"
          icon="plus"
          label="放大地图"
          :disabled="zoomLevel >= 12"
          @activate="$emit('zoom', 1.5)"
        />
        <MapButton
          class="tool-button"
          icon="minus"
          label="缩小地图"
          :disabled="zoomLevel <= 1"
          @activate="$emit('zoom', 1 / 1.5)"
        />
      </view>
      <MapButton
        class="tool-button locate-button"
        icon="target"
        :label="position ? '回到我的位置' : '定位我的位置'"
        :active="following"
        :color="following ? '#4f6d85' : '#48606d'"
        :disabled="locationStatus === 'locating'"
        @activate="$emit('locate')"
      />
    </view>

    <view
      v-if="layersOpen"
      class="layers-popover"
    >
      <text class="popover-title">地图显示</text>
      <view class="layer-options">
        <MapButton
          class="layer-option"
          :active="!nativeMap"
          @activate="$emit('update:nativeMap', false)"
        >
          <image
            class="layer-preview"
            :src="meta.image"
            mode="aspectFill"
          />
          <text>校园详图</text>
        </MapButton>
        <!-- #ifndef H5 -->
        <MapButton
          class="layer-option road-option"
          icon="route"
          :active="nativeMap"
          @activate="$emit('update:nativeMap', true)"
        >
          道路地图
        </MapButton>
        <!-- #endif -->
      </view>
      <MapButton
        class="layer-toggle"
        label="显示楼栋名称"
        :active="labels"
        toggle
        @activate="$emit('update:labels', !labels)"
      >
        <text>显示楼栋名称</text>
        <view
          class="switch"
          :class="{ on: labels }"
        >
          <view class="switch-knob" />
        </view>
      </MapButton>
      <MapButton
        class="layer-toggle"
        label="显示日程课表"
        :active="showSchedule"
        toggle
        @activate="$emit('toggle-schedule')"
      >
        <text>显示日程课表</text>
        <view
          class="switch"
          :class="{ on: showSchedule }"
        >
          <view class="switch-knob" />
        </view>
      </MapButton>
      <MapButton
        class="layer-toggle"
        @activate="$emit('overview')"
      >
        回到校区全景
        <MapIcon
          name="compass"
          :size="18"
        />
      </MapButton>
    </view>
  </view>
</template>

<script setup>
import MapButton from '@/components/MapButton.vue'
import MapIcon from '@/components/MapIcon.vue'

defineOptions({ options: { styleIsolation: 'shared' } })

defineProps({
  layersOpen: Boolean,
  meta: { type: Object, required: true },
  labels: Boolean,
  nativeMap: Boolean,
  showSchedule: Boolean,
  zoomLevel: { type: Number, default: 1.65 },
  position: { type: Object, default: null },
  locationStatus: { type: String, default: 'idle' },
  following: Boolean
})
defineEmits([
  'overview', 'zoom', 'locate', 'toggle-layers',
  'update:nativeMap', 'update:labels', 'toggle-schedule'
])
</script>

<style scoped lang="scss" src="./MapTools.scss"></style>
