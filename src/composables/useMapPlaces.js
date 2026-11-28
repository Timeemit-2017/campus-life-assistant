import { computed, ref } from 'vue'
import { STORAGE_KEYS, getStorage, setStorage } from '../utils/storage'
import { CAMPUS_META, XMU_PLACES, migrateMapFavorites } from '../utils/xmuMapData'
import { searchPlaces } from '../utils/map'

const FAVORITES_MIGRATION_KEY = 'cla_map_favorites_v2'

export function readStoredCampus() {
  return getStorage(STORAGE_KEYS.MAP_CAMPUS, 'siming') === 'xiangan' ? 'xiangan' : 'siming'
}

function loadFavorites() {
  const saved = getStorage(STORAGE_KEYS.MAP_FAVORITES, [])
  if (getStorage(FAVORITES_MIGRATION_KEY, false)) return Array.isArray(saved) ? saved : []

  const favorites = migrateMapFavorites(saved)
  if (setStorage(STORAGE_KEYS.MAP_FAVORITES, favorites)) {
    setStorage(FAVORITES_MIGRATION_KEY, true)
  }
  return favorites
}

export function useMapPlaces() {
  const campus = ref(readStoredCampus())
  const keyword = ref('')
  const category = ref('全部')
  const zone = ref('全部片区')
  const favorites = ref(loadFavorites())

  const meta = computed(() => CAMPUS_META[campus.value])
  const campusPlaces = computed(() => XMU_PLACES.filter((place) => place.campus === campus.value))
  const campusCounts = Object.fromEntries(
    Object.keys(CAMPUS_META).map((key) => [
      key,
      XMU_PLACES.filter((place) => place.campus === key).length
    ])
  )
  const zones = computed(() => [
    '全部片区',
    ...new Set(campusPlaces.value.map((place) => place.zone))
  ])
  const filteredPlaces = computed(() => {
    const candidates = campusPlaces.value.filter((place) => {
      const matchesZone = zone.value === '全部片区' || place.zone === zone.value
      const matchesCategory =
        category.value === '全部' ||
        (category.value === '收藏'
          ? favorites.value.includes(place.id)
          : place.cat === category.value)
      return matchesZone && matchesCategory
    })
    return searchPlaces(candidates, keyword.value)
  })
  const resultTitle = computed(() => {
    if (keyword.value) return '搜索结果'
    if (category.value === '收藏') return '我的收藏'
    if (category.value === '全部') return '探索' + meta.value.name
    return category.value + '地点'
  })

  function clearFilters() {
    keyword.value = ''
    category.value = '全部'
    zone.value = '全部片区'
  }

  function toggleFavorite(id) {
    const next = favorites.value.includes(id)
      ? favorites.value.filter((favoriteId) => favoriteId !== id)
      : [...favorites.value, id]
    if (!setStorage(STORAGE_KEYS.MAP_FAVORITES, next)) {
      uni.showToast({ title: '收藏保存失败，请重试', icon: 'none' })
      return
    }
    favorites.value = next
  }

  return {
    campus,
    meta,
    campusCounts,
    campusPlaces,
    keyword,
    category,
    zone,
    zones,
    favorites,
    filteredPlaces,
    resultTitle,
    clearFilters,
    toggleFavorite
  }
}
