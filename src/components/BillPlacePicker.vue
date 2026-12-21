<template>
  <view class="bill-place-picker">
    <view class="place-line">
      <button
        class="bill-btn place-trigger"
        @tap="open = !open"
      >
        <text v-if="snapshot" class="place-label">地图选点</text>
        <text class="place-name">{{ selectedName || '添加校园位置（可选）' }}</text>
        <text>{{ open ? '收起' : '⌄' }}</text>
      </button>
      <button
        v-if="selectedName"
        class="bill-btn clear-place"
        aria-label="清除位置"
        @tap="choose(null)"
      >
        清除
      </button>
    </view>
    <view
      v-if="open"
      class="place-options"
    >
      <input
        v-model="keyword"
        class="place-search"
        placeholder="搜索楼栋、食堂或别名"
        aria-label="搜索账单地点"
      />
      <view class="campus-tabs">
        <button
          class="bill-btn"
          v-for="item in campuses"
          :key="item.key"
          :class="{ active: campus === item.key }"
          @tap="campus = item.key"
        >
          {{ item.label }}
        </button>
        <button class="bill-btn" @tap="choose(null)">不设位置</button>
      </view>
      <scroll-view
        scroll-y
        class="place-results"
      >
        <template v-if="onlineMapEnabled && keyword.trim().length >= 2">
          <button class="bill-btn" :disabled="busy" @tap="searchOnline">{{ busy ? '查询中…' : '用此关键词查询高德' }}</button>
          <text v-if="message" class="place-result-label no-results">{{ message }}</text>
          <button class="bill-btn" v-for="item in online" :key="'online-' + item.id" @tap="choose(item.id)">
            <text class="place-result-label">{{ item.name }}</text>
            <text class="place-result-label">靠近高德地点「{{ item.source }}」</text>
          </button>
        </template>
        <button
          class="bill-btn"
          v-for="place in choices"
          :key="place.id"
          @tap="choose(place.id)"
        >
          <text class="place-result-label">{{ place.name }}</text>
          <text class="place-result-label">{{ place.cat }} · {{ place.zone }}</text>
        </button>
        <text v-if="!choices.length && !online.length && !message" class="place-result-label no-results">没有匹配的校园地点，可暂不设置。</text>
        <text v-else-if="!keyword" class="place-result-label no-results">输入名称查找更多地点</text>
      </scroll-view>
    </view>
    <view v-else-if="suggestions.length" class="campus-tabs">
      <button class="bill-btn" v-for="place in suggestions" :key="place.id" @tap="choose(place.id)">
        {{ place.name }} · {{ place.campus === 'siming' ? '思明' : '翔安' }}
      </button>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { XMU_PLACES, findPlaceById } from '@/utils/xmuMapData'
import { searchPlaces } from '@/utils/map'
import { onlineMapEnabled, onlinePlaces } from '@/utils/onlineMap'

const props = defineProps({
  modelValue: { type: Number, default: null },
  merchant: { type: String, default: '' },
  snapshot: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue'])
const campuses = [{ key: 'siming', label: '思明' }, { key: 'xiangan', label: '翔安' }]
const open = ref(false)
const keyword = ref('')
const campus = ref('siming')
const selected = computed(() => findPlaceById(props.modelValue) || props.snapshot)
const selectedName = computed(() => selected.value ? selected.value.name || '自选位置' : '')
const places = computed(() => XMU_PLACES.filter((place) => place.campus === campus.value))
const choices = computed(() => searchPlaces(places.value, keyword.value).slice(0, 25))
const busy = ref(false)
const online = ref([])
const message = ref('')
watch([keyword, campus], () => {
  online.value = []
  message.value = ''
})

async function searchOnline() {
  if (busy.value) return
  const term = keyword.value
  const area = campus.value
  busy.value = true
  try {
    const matches = await onlinePlaces(term, places.value)
    if (term !== keyword.value || area !== campus.value) return
    online.value = matches
    message.value = matches.length ? '' : '附近未找到可选的校园地点'
  } catch (error) {
    if (term === keyword.value && area === campus.value) message.value = error.message
  } finally {
    busy.value = false
  }
}

const suggestions = computed(() => {
  if (selected.value || !props.merchant) return []
  const keyword = props.merchant.replace(/厦门大学|厦大|思明校区|翔安校区|有限公司|分店|商户|门店|窗口/g, '').trim()
  if (keyword.length < 2) return []
  const direct = searchPlaces(XMU_PLACES, keyword)
  return (direct.length ? direct : searchPlaces(XMU_PLACES, keyword.slice(0, 2))).slice(0, 3)
})

watch(selected, (place) => {
  if (place?.campus) campus.value = place.campus
  keyword.value = ''
  open.value = false
}, { immediate: true })

function choose(id) {
  emit('update:modelValue', id)
  open.value = false
}
</script>

<style scoped lang="scss">
.bill-btn {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  &::after {
    border: 0;
  }
}
.place-line {
  display: flex;
  align-items: center;
  gap: 8px;
}
.place-trigger {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  color: $brand-deep;
  background: $color-bg-soft;
  border: 1px solid $color-border;
  border-radius: 10px;
  text-align: left;
}
.place-label {
  flex-shrink: 0;
  padding: 2px 6px;
  background: $brand-color;
  color: #fff;
  border-radius: 6px;
  font-size: 11px;
}
.place-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.clear-place {
  padding: 8px;
  background: transparent;
  color: $color-text-secondary;
}
.place-options {
  margin-top: 8px;
  padding: 12px;
  background: $color-bg-soft;
  border-radius: 12px;
}
.place-search {
  height: 38px;
  padding: 0 10px;
  background: $color-bg-card;
  border-radius: 8px;
  font-size: 14px;
}
.campus-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 0;
  .bill-btn {
    padding: 4px 12px;
    background: $color-bg-card;
    color: $color-text-secondary;
    &.active {
      color: #fff;
      background: $brand-color;
    }
  }
}
.place-results {
  height: 180px;
  .bill-btn {
    display: flex;
    flex-direction: column;
    width: 100%;
    text-align: left;
    padding: 8px 4px;
    color: $color-text-primary;
    background: transparent;
    border-bottom: 1px solid $color-border;
    .place-result-label:last-child {
      color: $color-text-secondary;
      font-size: 12px;
    }
  }
}
.no-results {
  display: block;
  padding: 12px 4px;
  font-size: 12px;
  color: $color-text-secondary;
}
</style>
