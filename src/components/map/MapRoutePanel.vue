<template>
  <view class="route-panel">
    <view class="sheet-heading">
      <MapButton
        class="icon-button"
        icon="back"
        label="返回地点详情"
        @activate="$emit('back')"
      />
      <text>步行出发</text>
      <view class="walking-badge">
        <MapIcon
          name="walk"
          :size="17"
        />
        步行
      </view>
    </view>
    <view class="route-stops">
      <view class="route-stop">
        <view class="stop-dot start-dot" />
        <MapButton
          class="route-origin"
          @activate="$emit('locate')"
        >
          <view>
            <text>{{ position ? '我的位置' : '点击获取我的位置' }}</text>
            <text>{{ position ? '重新定位' : '允许定位后使用当前位置' }}</text>
          </view>
        </MapButton>
      </view>
      <view class="route-stop">
        <view class="stop-dot end-dot" />
        <text>{{ place.name }}</text>
      </view>
    </view>
    <view
      v-if="position && hasMapCoordinates(place)"
      class="route-distance"
    >
      <text>{{ distance }}</text>
      <text>直线距离</text>
    </view>
    <text class="route-note">
      {{
        hasMapCoordinates(place)
          ? '步行路线和预计时间将在地图应用中展示。'
          : '请在地图搜索结果中确认楼栋与入口。'
      }}
    </text>
    <!-- #ifdef H5 -->
    <a
      class="primary-action route-button"
      :href="mapRouteUrl(place, position)"
      target="_blank"
      rel="noopener noreferrer"
    >
      <MapIcon
        name="route"
        color="#fff"
        :size="20"
      />
      {{ hasMapCoordinates(place) ? '打开高德步行导航' : '在高德搜索此地点' }}
      <text>↗</text>
    </a>
    <!-- #endif -->
    <!-- #ifndef H5 -->
    <MapButton
      class="primary-action route-button"
      icon="route"
      color="#fff"
      @activate="$emit('navigate', place)"
    >
      {{ hasMapCoordinates(place) ? '打开地图导航' : '复制地点名称' }}
    </MapButton>
    <!-- #endif -->
  </view>
</template>

<script setup>
import MapIcon from '../MapIcon.vue'
import MapButton from '../MapButton.vue'
import { hasMapCoordinates, mapRouteUrl } from '@/utils/map'

// 让面板的 scoped 样式在小程序中也能作用于 MapButton 及其插槽。
defineOptions({ options: { styleIsolation: 'shared' } })

defineProps({
  place: { type: Object, required: true },
  position: { type: Object, default: null },
  distance: { type: String, default: '' }
})
defineEmits(['back', 'locate', 'navigate'])
</script>

<style scoped lang="scss">
@use './mapPanel.scss';

.route-panel {
  padding: 0 18px 18px;
  min-height: 0;
  overflow-y: auto;
}
.route-panel .sheet-heading {
  padding: 0;
  font-size: 16px;
  justify-content: flex-start;
}
.walking-badge {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 3px;
  border-radius: 15px;
  background: $brand-color-light;
  color: $brand-color;
  font-size: 11px;
  font-weight: 500;
  padding: 5px 9px;
}
.route-stops {
  margin: 12px 0;
  border: 1px solid $color-border;
  border-radius: 13px;
  padding: 3px 14px;
  background: $color-bg-soft;
}
.route-stop {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 49px;
  font-size: 14px;
}
.route-stop + .route-stop {
  border-top: 1px solid $color-border;
}
.stop-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.start-dot {
  background: $brand-color;
}
.end-dot {
  background: $color-warning;
}
.route-origin {
  font-size: 13px;
  width: 100%;
  justify-content: flex-start;
  text {
    display: block;
    text-align: left;
  }
  text:last-child {
    font-size: 10px;
    color: $color-text-secondary;
  }
}
.route-distance {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 12px 0;
  text:first-child {
    font-size: 24px;
    font-weight: 700;
  }
  text:last-child {
    font-size: 11px;
    color: $color-text-secondary;
  }
}
.route-note {
  display: block;
  color: $color-text-secondary;
  font-size: 11px;
  line-height: 1.8;
  margin: 10px 0 14px;
}
.route-button > text:last-child {
  margin-left: auto;
}
@media (min-width: 900px) {
  .route-panel {
    padding: 22px;
  }
  .route-panel .sheet-heading {
    padding-top: 0;
  }
}
</style>
