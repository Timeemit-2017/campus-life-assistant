<template>
  <view class="location-field">
    <text>地点</text>
    <input
      class="location-input"
      v-if="!draft.followLocation"
      :value="draft.locationText"
      maxlength="60"
      placeholder="楼栋或教室，如群贤二 404"
      @input="search($event.detail.value)"
    />
    <view class="quick-places">
      <button
        v-if="draft.kind === 'event'"
        class="quick-places__item"
        :class="{ selected: draft.followLocation }"
        @tap="follow"
      >随我的位置</button>
      <button
        v-for="place in candidates"
        :key="place.id"
        class="quick-places__item"
        @tap="select(place)"
      >{{ place.name }} · {{ place.campus === 'siming' ? '思明' : '翔安' }}</button>
    </view>
    <text v-if="draft.followLocation" class="match-hint is-matched">在地图开启定位后跟随</text>
    <text v-else-if="draft.freePoint" class="match-hint is-matched">地图自选位置</text>
    <text v-else-if="match" class="match-hint is-matched">已匹配：{{ match.placeName }} · {{ match.campus === 'siming' ? '思明' : '翔安' }}</text>
    <text v-else-if="draft.locationText" class="match-hint">未匹配地点，保存后不在地图显示</text>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { searchPlaces } from '@/utils/map'
import { matchPlace } from '@/utils/schedule'
import { XMU_PLACES, findPlaceById } from '@/utils/xmuMapData'

const props = defineProps({ draft: { type: Object, required: true } })
const candidates = computed(() => {
  const { locationText, followLocation, freePoint } = props.draft
  if (!locationText || followLocation || freePoint) return []
  return searchPlaces(XMU_PLACES, locationText).slice(0, 4)
})
const match = computed(() => {
  const selected = props.draft.placeId && findPlaceById(props.draft.placeId)
  if (selected) return { placeName: selected.name, campus: selected.campus }
  return matchPlace(props.draft.locationText, XMU_PLACES)
})
function search(locationText) {
  Object.assign(props.draft, { locationText, placeId: null, freePoint: null, followLocation: false })
}
function select(place) {
  search(place.name)
  props.draft.placeId = place.id
}
function follow() {
  const enabled = !props.draft.followLocation
  search(enabled ? '随我的位置' : '')
  props.draft.followLocation = enabled
}
</script>

<style scoped lang="scss">
.location-field {
  margin-bottom: 14px;
  font-size: 13px;
  .location-input {
    margin-top: 6px;
    height: 46px;
    box-sizing: border-box;
    font-size: 14px;
    padding: 0 12px;
    border: 1px solid $color-border;
    border-radius: 12px;
    background: $color-bg-card;
  }
}
.quick-places__item.selected { color: #fff; background: $brand-color; }
.match-hint { display: block; }
.quick-places {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.quick-places__item {
  margin: 0;
  line-height: 1.6;
  padding: 4px 9px;
  border: 1px solid $color-border;
  border-radius: 999px;
  background: $color-bg-card;
  color: $color-text-regular;
  font-size: 12px;
}
.match-hint {
  margin-top: 7px;
  padding: 7px 10px;
  border-radius: 9px;
  background: $color-warning-bg;
  color: $color-warning;
  font-size: 11px;
  line-height: 1.6;
  &.is-matched {
    background: $color-success-bg;
    color: $color-success;
  }
}
</style>
