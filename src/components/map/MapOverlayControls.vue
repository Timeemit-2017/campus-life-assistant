<template>
  <view class="map-overlays">
    <view class="search-rail">
      <view class="search-surface">
        <MapButton
          class="campus-picker"
          :label="'选择校区，当前' + meta.name"
          @activate="$emit('toggle-overlay', 'campus')"
        >
          {{ meta.name }}
          <MapIcon
            name="chevron"
            :size="14"
          />
        </MapButton>
        <view class="search-divider" />
        <MapIcon
          v-if="!keyword"
          name="search"
          :size="20"
          color="#75838e"
        />
        <input
          v-model="searchModel"
          class="search-input"
          :placeholder="searchPlaceholder"
          aria-label="搜索校园地点"
          confirm-type="search"
          @focus="$emit('focus-search')"
          @keydown="onSearchKeydown"
          @confirm="selectFirstResult"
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
          <view class="campus-copy">
            <text class="overlay-label">{{ item.name }}</text>
            <text class="overlay-label">{{ campusCounts[key] }} 个校园地点</text>
          </view>
          <text class="overlay-label" v-if="campus === key">✓</text>
        </MapButton>
      </view>
      <view class="quick-filters">
        <scroll-view class="filter-scroll" scroll-x :show-scrollbar="false">
          <view class="filter-row">
            <MapButton
              class="filter-chip"
              icon="wallet"
              :size="17"
              :active="billLayer !== 'places'"
              :color="billLayer === 'places' ? '#1a5ba8' : '#fff'"
              @activate="$emit('bills')"
            >
              账单地图
            </MapButton>
            <MapButton
              v-for="item in categories"
              :key="item.cat"
              class="filter-chip"
              :icon="item.icon"
              :size="17"
              :active="billLayer === 'places' && category === item.cat"
              :color="billLayer === 'places' && category === item.cat ? '#fff' : colors[item.cat]"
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
              :color="showSchedule ? '#fff' : '#1a5ba8'"
              @activate="$emit('toggle-schedule')"
            >
              课表
            </MapButton>
          </view>
        </scroll-view>
        <MapButton
          class="filter-chip"
          icon="list"
          :size="17"
          :active="overlay === 'more'"
          :color="overlay === 'more' ? '#fff' : '#315370'"
          @activate="$emit('toggle-overlay', 'more')"
        >
          更多
        </MapButton>
      </view>
      <view v-if="overlay === 'results'" class="match-list">
        <view class="match-head">
          <text>{{ category === '全部' ? '搜索结果' : category }} · {{ results.length }} 个地点</text>
          <MapButton class="overlay-action" icon="up" label="收起搜索结果" :size="18" @activate="$emit('close-overlay')" />
        </view>
        <scroll-view v-if="results.length" class="match-scroll" scroll-y>
          <MapButton
            v-for="(place, index) in results.slice(0, resultLimit)"
            :key="place.id"
            class="match-row"
            :class="{ 'is-keyboard-active': index === activeResultIndex }"
            :icon="icons[place.cat]"
            :color="colors[place.cat]"
            :size="18"
            :label="place.name"
            @activate="$emit('select-place', place)"
          >
            <text class="overlay-label">{{ place.name }}</text>
            <text class="overlay-label">{{ place.zone }}</text>
          </MapButton>
          <MapButton v-if="results.length > resultLimit" class="match-row" @activate="resultLimit += 20">
            显示更多
          </MapButton>
        </scroll-view>
        <text v-else class="match-empty">
          {{ category === '收藏' && !keyword ? '这个校区还没有收藏地点' : '没有匹配的地点，试试其他名称或分类' }}
        </text>
      </view>
      <view
        v-if="overlay === 'more'"
        class="more-filters"
      >
        <MapButton class="overlay-action" @activate="switchAppTab('index')">首页概览</MapButton>
        <MapButton
          class="overlay-action"
          v-for="cat in extraCategories"
          :key="cat"
          :active="category === cat"
          toggle
          @activate="$emit('select-category', cat)"
        >
          {{ cat }}
        </MapButton>
        <MapButton class="overlay-action" @activate="$emit('toggle-overlay', 'shuttle')">校车信息</MapButton>
      </view>
    </view>

    <view
      v-if="overlay === 'shuttle'"
      class="modal-shade"
      @tap.self="$emit('close-overlay')"
    >
      <view class="shuttle-card" @tap.stop>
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
import { computed, ref, watch } from 'vue'
import MapButton from '@/components/MapButton.vue'
import MapIcon from '@/components/MapIcon.vue'
import { CAMPUS_META } from '@/utils/xmuMapData'
import { switchAppTab } from '@/utils/navigation'
import {
  SHUTTLE_URL,
  PLACE_COLORS as colors,
  PLACE_ICONS as icons,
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
  results: { type: Array, required: true },
  category: { type: String, default: '全部' },
  billLayer: { type: String, default: 'places' },
  showSchedule: Boolean
})

const emit = defineEmits([
  'update:keyword',
  'toggle-overlay',
  'close-overlay',
  'focus-search',
  'select-campus',
  'select-category',
  'select-place',
  'toggle-schedule',
  'copy-shuttle',
  'bills'
])

let searchPlaceholder = '搜楼栋、食堂、宿舍'
// #ifdef MP-WEIXIN
searchPlaceholder = '搜索地点'
// #endif
const resultLimit = ref(20)
const activeResultIndex = ref(0)

watch(() => props.results, () => {
  resultLimit.value = 20
  activeResultIndex.value = 0
})

function selectFirstResult() {
  if (!props.keyword && props.category === '全部') return
  const place = props.results[activeResultIndex.value] || props.results[0]
  if (place) emit('select-place', place)
}

function onSearchKeydown(event) {
  const key = event.key
  if (key === 'Escape') {
    event.preventDefault()
    emit('update:keyword', '')
    emit('close-overlay')
    return
  }
  if (!props.results.length) return
  if (key === 'ArrowDown') {
    event.preventDefault()
    activeResultIndex.value = Math.min(props.results.length - 1, activeResultIndex.value + 1)
  } else if (key === 'ArrowUp') {
    event.preventDefault()
    activeResultIndex.value = Math.max(0, activeResultIndex.value - 1)
  } else if (key === 'Enter') {
    event.preventDefault()
    selectFirstResult()
  }
}

const searchModel = computed({
  get: () => props.keyword,
  set: (value) => emit('update:keyword', value)
})
</script>

<style scoped lang="scss" src="./MapOverlayControls.scss"></style>
