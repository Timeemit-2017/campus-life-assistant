<template>
  <view
    class="place-browser"
    :class="{ 'is-expanded': expanded }"
  >
    <view class="sheet-heading">
      <view>
        <text>{{ title }}</text>
        <text class="result-count">{{ places.length }}</text>
      </view>
      <MapButton
        class="list-toggle"
        :icon="expanded ? 'chevron' : 'up'"
        :size="15"
        @activate="$emit('update:expanded', !expanded)"
      >
        {{ expanded ? '收起' : '查看列表' }}
      </MapButton>
    </view>
    <view class="browser-filter">
      <text>{{ filterHint }}</text>
      <!-- #ifdef H5 -->
      <select
        :value="zone"
        @change="$emit('update:zone', $event.target.value)"
        aria-label="按片区筛选"
      >
        <option
          v-for="item in zones"
          :key="item"
          :value="item"
        >
          {{ item }}
        </option>
      </select>
      <!-- #endif -->
      <!-- #ifndef H5 -->
      <picker
        :range="zones"
        :value="zones.indexOf(zone)"
        @change="$emit('update:zone', zones[Number($event.detail.value)])"
      >
        <text>{{ zone }} ▾</text>
      </picker>
      <!-- #endif -->
    </view>
    <scroll-view
      class="results-list"
      scroll-y
    >
      <view
        v-if="!places.length"
        class="empty-state"
      >
        <MapIcon
          name="search"
          :size="34"
          color="#75838e"
        />
        <text>
          {{ emptyFavorites ? '还没有收藏地点' : '没有找到这个地点' }}
        </text>
        <text>
          {{ emptyFavorites ? '打开地点详情，点一下收藏。' : '换个楼名，或试试其他分类。' }}
        </text>
        <MapButton
          class="reset-button"
          @activate="$emit('reset')"
        >
          查看全部地点
        </MapButton>
      </view>
      <MapButton
        v-for="place in places"
        :key="place.id"
        class="place-row"
        :active="place.id === selectedId"
        @activate="$emit('select', place)"
      >
        <view
          class="row-symbol"
          :style="{ background: colors[place.cat] + '12' }"
        >
          <MapIcon
            :name="icons[place.cat]"
            :color="colors[place.cat]"
            :size="19"
          />
        </view>
        <view class="place-row__body">
          <text class="place-row__name">{{ place.name }}</text>
          <text class="place-row__meta">
            {{ place.cat }} · {{ place.zone }}
            <text v-if="favorites.includes(place.id)">· ★</text>
          </text>
        </view>
        <text class="place-row__distance">
          {{ position && hasMapCoordinates(place) ? distanceTo(place) : '›' }}
        </text>
      </MapButton>
    </scroll-view>
    <view class="collapsed-preview">
      <MapButton
        v-for="place in places.slice(0, 3)"
        :key="place.id"
        class="quick-place"
        :icon="icons[place.cat]"
        :size="18"
        :color="colors[place.cat]"
        @activate="$emit('select', place)"
      >
        <text>{{ place.name }}</text>
      </MapButton>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import MapIcon from '../MapIcon.vue'
import MapButton from '../MapButton.vue'
import { hasMapCoordinates } from '@/utils/map'
import { calcDistanceText } from '@/utils/xmuMapData'
import { PLACE_COLORS as colors, PLACE_ICONS as icons } from '@/utils/mapPresentation'

// 让面板的 scoped 样式在小程序中也能作用于 MapButton 及其插槽。
defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  places: { type: Array, required: true },
  title: { type: String, required: true },
  selectedId: { type: Number, default: null },
  category: { type: String, required: true },
  keyword: { type: String, default: '' },
  zone: { type: String, required: true },
  zones: { type: Array, required: true },
  favorites: { type: Array, required: true },
  position: { type: Object, default: null },
  expanded: Boolean
})
defineEmits(['select', 'reset', 'update:zone', 'update:expanded'])

const emptyFavorites = computed(() => props.category === '收藏' && !props.keyword)
const filterHint = computed(() => {
  if (props.category === '全部' && !props.keyword) return '按片区筛选，或点击地点查看位置'
  if (props.category === '收藏') return '收藏的地点都在这里'
  return '点击地点，在地图上查看'
})

function distanceTo(place) {
  return calcDistanceText(props.position.lat, props.position.lng, place.lat, place.lng)
}
</script>

<style scoped lang="scss">
@use './mapPanel.scss';

.result-count {
  display: inline-block;
  font-size: 11px;
  font-weight: 500;
  margin-left: 8px;
  color: $color-text-regular;
  background: $color-bg-soft;
  padding: 1px 7px;
  border-radius: 6px;
}
.list-toggle {
  font-size: 11px;
  color: $color-text-regular;
  font-weight: 400;
}
.browser-filter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 8px 18px 12px;
  color: $color-text-secondary;
  font-size: 11px;
  select {
    background: $color-bg-soft;
    border: 0;
    color: $color-text-regular;
    font-size: 11px;
    border-radius: 6px;
    padding: 5px;
    max-width: 100px;
  }
}
.place-browser {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.results-list {
  display: none;
  min-height: 0;
  flex: 1;
}
.place-browser.is-expanded .results-list {
  display: block;
  flex: 0 1 auto;
  height: 36vh;
  max-height: 36vh;
}
.place-row {
  justify-content: flex-start;
  gap: 12px;
  padding: 13px 18px;
  width: 100%;
  border-top: 1px solid $color-border;
}
.place-row.is-active {
  background: $brand-color-light;
}
.row-symbol {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 37px;
  height: 37px;
  border-radius: 11px;
  flex-shrink: 0;
}
.place-row__body {
  flex: 1;
  min-width: 0;
  text-align: left;
}
.place-row__name {
  display: block;
  font-size: 14px;
  font-weight: 600;
}
.place-row__meta {
  display: block;
  font-size: 11px;
  color: $color-text-secondary;
  margin-top: 3px;
}
.place-row__distance {
  font-size: 12px;
  color: $color-text-regular;
  white-space: nowrap;
}
.collapsed-preview {
  display: flex;
  gap: 8px;
  padding: 2px 16px 17px;
}
.quick-place {
  padding: 9px 10px;
  background: $color-bg-soft;
  border-radius: 10px;
  font-size: 11px;
  min-width: 0;
  flex: 1;
  text {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
.place-browser.is-expanded .collapsed-preview {
  display: none;
}
.empty-state {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 8px;
  padding: 30px 20px;
  font-size: 14px;
  > text:nth-of-type(2) {
    font-size: 12px;
    color: $color-text-secondary;
  }
}
.reset-button {
  padding: 8px 15px;
  color: $brand-color;
  border: 1px solid $color-border;
  border-radius: 9px;
  font-size: 12px;
  margin-top: 7px;
}
@media (min-width: 900px) {
  .list-toggle {
    display: none;
  }
  .results-list,
  .place-browser.is-expanded .results-list {
    display: block;
    height: calc(100vh - 335px);
    max-height: calc(100vh - 335px);
  }
  .collapsed-preview {
    display: none;
  }
  .browser-filter {
    margin-bottom: 14px;
  }
  .place-row:hover {
    background: $color-bg-soft;
  }
}
@media (max-height: 700px) and (max-width: 899px) {
  .place-browser.is-expanded .results-list {
    height: 29vh;
    max-height: 29vh;
  }
}
</style>
