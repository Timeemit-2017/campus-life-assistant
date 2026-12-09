<template>
  <view class="map-overlays">
    <view class="search-rail">
      <view class="map-brand">
        <view class="brand-mark">
          <MapIcon
            name="compass"
            color="#fff"
          />
        </view>
        <text>校园地图</text>
        <text>XMU MAP</text>
      </view>
      <view class="search-surface">
        <MapButton
          class="campus-picker"
          :label="'选择校区，当前' + meta.name"
          @activate="$emit('toggle-overlay', 'campus')"
        >
          {{ meta.name.slice(0, 2) }}
          <MapIcon
            name="chevron"
            :size="14"
          />
        </MapButton>
        <view class="search-divider" />
        <MapIcon
          name="search"
          :size="20"
          color="#75838e"
        />
        <input
          v-model="searchModel"
          class="search-input"
          placeholder="搜楼栋、食堂、宿舍"
          aria-label="搜索校园地点"
          confirm-type="search"
          @focus="$emit('focus-search')"
        />
        <MapButton
          v-if="keyword"
          class="icon-button"
          icon="close"
          label="清空搜索"
          :size="16"
          @activate="$emit('update:keyword', '')"
        />
      </view>
      <view
        v-if="overlay === 'campus'"
        class="campus-menu"
      >
        <MapButton
          v-for="(item, key) in CAMPUS_META"
          :key="key"
          class="campus-option"
          :active="campus === key"
          toggle
          :label="item.name"
          icon="school"
          @activate="$emit('select-campus', key)"
        >
          <view>
            <text>{{ item.name }}</text>
            <text>{{ campusCounts[key] }} 个校园地点</text>
          </view>
          <text v-if="campus === key">✓</text>
        </MapButton>
      </view>
      <scroll-view
        class="quick-filters"
        scroll-x
        :show-scrollbar="false"
      >
        <view class="filter-row">
          <MapButton
            v-for="item in categories"
            :key="item.cat"
            class="filter-chip"
            :icon="item.icon"
            :size="17"
            :active="category === item.cat"
            :color="category === item.cat ? '#fff' : colors[item.cat]"
            toggle
            @activate="$emit('select-category', item.cat)"
          >
            {{ item.label }}
          </MapButton>
          <MapButton
            class="filter-chip"
            icon="bus"
            :size="17"
            :active="overlay === 'shuttle'"
            :color="overlay === 'shuttle' ? '#fff' : '#567a6e'"
            @activate="$emit('toggle-overlay', 'shuttle')"
          >
            校车
          </MapButton>
          <MapButton
            class="filter-chip"
            icon="calendar"
            :size="17"
            :active="showSchedule"
            :color="showSchedule ? '#fff' : '#4f6d85'"
            @activate="$emit('toggle-schedule')"
          >
            课表
          </MapButton>
          <MapButton
            class="filter-chip"
            icon="list"
            :size="17"
            :active="overlay === 'more'"
            @activate="$emit('toggle-overlay', 'more')"
          >
            更多
          </MapButton>
        </view>
      </scroll-view>
      <view
        v-if="overlay === 'more'"
        class="more-filters"
      >
        <MapButton
          v-for="cat in extraCategories"
          :key="cat"
          :active="category === cat"
          toggle
          @activate="$emit('select-category', cat)"
        >
          {{ cat }}
        </MapButton>
        <MapButton @activate="$emit('toggle-overlay', 'shuttle')">校车信息</MapButton>
      </view>
    </view>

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
        :active="overlay === 'layers'"
        @activate="$emit('toggle-overlay', 'layers')"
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
      v-if="overlay === 'layers'"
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
          <view />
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
          <view />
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

    <view
      v-if="overlay === 'shuttle'"
      class="modal-shade"
      @tap.self="$emit('close-overlay')"
    >
      <view class="shuttle-card">
        <view class="sheet-heading">
          <text>校车信息</text>
          <MapButton
            class="icon-button"
            icon="close"
            label="关闭校车信息"
            @activate="$emit('close-overlay')"
          />
        </view>
        <MapIcon
          name="bus"
          :size="38"
        />
        <text>跨校区出行，先看最新通知</text>
        <text class="shuttle-note">
          翔安校区官网发布教职工班车时刻及站点调整。乘车资格、班次和停靠点以当日通知为准。
        </text>
        <!-- #ifdef H5 -->
        <a
          class="primary-action"
          :href="SHUTTLE_URL"
          target="_blank"
          rel="noopener noreferrer"
        >
          查看官方班车通知 ↗
        </a>
        <!-- #endif -->
        <!-- #ifndef H5 -->
        <MapButton
          class="primary-action"
          @activate="$emit('copy-shuttle')"
        >
          复制官方通知链接
        </MapButton>
        <!-- #endif -->
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import MapButton from '@/components/MapButton.vue'
import MapIcon from '@/components/MapIcon.vue'
import { CAMPUS_META } from '@/utils/xmuMapData'
import {
  SHUTTLE_URL,
  PLACE_COLORS as colors,
  QUICK_CATEGORIES as categories,
  EXTRA_CATEGORIES as extraCategories
} from '@/utils/mapPresentation'

defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  overlay: { type: String, default: '' },
  campus: { type: String, required: true },
  meta: { type: Object, required: true },
  campusCounts: { type: Object, required: true },
  keyword: { type: String, default: '' },
  category: { type: String, default: '全部' },
  labels: Boolean,
  nativeMap: Boolean,
  showSchedule: Boolean,
  zoomLevel: { type: Number, default: 1.65 },
  position: { type: Object, default: null },
  locationStatus: { type: String, default: 'idle' },
  following: Boolean
})

const emit = defineEmits([
  'update:keyword',
  'update:labels',
  'update:nativeMap',
  'toggle-overlay',
  'close-overlay',
  'focus-search',
  'select-campus',
  'select-category',
  'overview',
  'zoom',
  'locate',
  'toggle-schedule',
  'copy-shuttle'
])

const searchModel = computed({
  get: () => props.keyword,
  set: (value) => emit('update:keyword', value)
})
</script>

<style scoped lang="scss" src="./MapOverlayControls.scss"></style>
