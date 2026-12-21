<template>
  <view class="route-panel">
    <view class="row">
      <text class="heading">去{{ target.name }}</text>
      <MapButton class="route-choice" label="关闭路线" icon="close" @activate="$emit('close')" />
    </view>
    <view class="row">
      <input
        v-model="keyword" class="origin" placeholder="搜索起点" maxlength="40"
        @input="origin = null"
      />
      <MapButton class="route-choice route-btn" icon="target" :size="16" @activate="locate">我的位置</MapButton>
    </view>
    <view v-if="!origin" class="origins">
      <button class="route-choice" v-for="place in candidates" :key="place.id" @tap="select(place)">{{ place.name }}</button>
      <text v-if="!candidates.length">未找到有导航坐标的地点</text>
    </view>
    <view class="row">
      <button class="route-choice" :class="{ active: mode === 'walk' }" @tap="mode = 'walk'">步行</button>
      <button class="route-choice" :class="{ active: mode === 'bike' }" @tap="mode = 'bike'">骑行</button>
      <MapButton class="route-choice route-btn" icon="route" :size="16" @activate="navigate">外部导航</MapButton>
    </view>
    <text v-if="route" class="estimate">约 {{ route.meters }} 米 · {{ route.minutes }} 分钟</text>
    <text v-if="route">{{ route.online ? '高德路线' : '校园路网估算' }}，虚线为接驳段{{ mode === 'bike' ? '，请遵守限骑标识' : '' }}</text>
    <button v-if="onlineMapEnabled && origin" :disabled="busy" @tap="requestOnline">
      {{ busy ? '查询中…' : '发送起终点至高德查询' }}
    </button>
    <text v-if="message">{{ message }}</text>
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import MapButton from '@/components/MapButton.vue'
import { searchPlaces, hasMapCoordinates, openPlaceNavigation } from '@/utils/map'
import { loadRoads, campusRoute } from '@/utils/campusRoute'
import { onlineMapEnabled, onlineRoute } from '@/utils/onlineMap'

const props = defineProps({ target: Object, places: Array, meta: Object, position: Object })
const emit = defineEmits(['close', 'route', 'locate'])
const keyword = ref('')
const mode = ref('walk')
const origin = ref(null)
const locating = ref(false)
const message = ref('')
const route = ref(null)
const busy = ref(false)
let revision = 0
const candidates = computed(() => searchPlaces(props.places, keyword.value)
  .filter(place => place.id !== props.target.id && hasMapCoordinates(place)).slice(0, 6))

function select(place) {
  locating.value = false
  origin.value = place
  keyword.value = place.name || '我的位置'
}
function locate() {
  if (props.position) return select(props.position)
  locating.value = true
  emit('locate')
}
function navigate() {
  openPlaceNavigation(props.target, origin.value, mode.value)
}
async function requestOnline() {
  if (busy.value || !origin.value) return
  const request = ++revision
  busy.value = true
  try {
    const result = await onlineRoute(origin.value, props.target, mode.value, props.meta.bounds)
    if (revision !== request) return
    message.value = ''
    route.value = result
    emit('route', result.points)
  } catch (error) {
    if (revision === request) message.value = error.message
  } finally {
    if (revision === request) busy.value = false
  }
}
onUnmounted(() => { revision++ })
if (props.position) select(props.position)
watch(() => props.position, point => {
  if (locating.value && point) select(point)
})
watch([origin, mode], async ([start, travel]) => {
  const request = ++revision
  busy.value = false
  message.value = ''
  route.value = null
  emit('route', [])
  if (!start) return
  try {
    const graph = await loadRoads(props.meta)
    if (revision !== request) return
    route.value = campusRoute(graph, start, props.target, travel)
    if (!route.value) message.value = '校园路网无法连接这两个位置，请改用外部导航'
    else emit('route', route.value.points)
  } catch {
    if (revision === request) message.value = '路网读取失败，请重新选择起点或使用外部导航'
  }
}, { immediate: true })
</script>

<style scoped lang="scss">
.route-panel {
  padding: 14px 16px;
  font-size: 12px;
  color: $color-text-regular;
  overflow-y: auto;
}
.row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.route-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1.2;
}
.heading, .estimate { display: block; font-size: 16px; font-weight: 700; color: $brand-deep; }
.origin { background: $color-bg-soft; border-radius: 8px; padding: 8px; min-width: 0; flex: 1; }
.origins { max-height: 115px; margin-bottom: 8px; overflow-y: auto; }
.route-choice { background: $color-bg-soft; color: $color-text-primary; font-size: 13px; padding: 7px 12px; }
.route-choice::after { border: 0; }
.origins .route-choice { background: transparent; text-align: left; }
.active { color: #fff; background: $brand-color; }
</style>
