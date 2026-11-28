<template>
  <view class="place-detail">
    <view class="detail-heading">
      <view
        class="place-symbol"
        :style="{ background: colors[place.cat] + '18' }"
      >
        <MapIcon
          :name="icons[place.cat]"
          :color="colors[place.cat]"
          :size="25"
        />
      </view>
      <view class="detail-heading__body">
        <text class="detail-title">{{ place.name }}</text>
        <text class="detail-category">{{ place.cat }} · {{ place.zone }}</text>
      </view>
      <MapButton
        class="icon-button"
        icon="close"
        label="关闭地点详情"
        :size="18"
        @activate="$emit('close')"
      />
    </view>
    <text
      v-if="place.status"
      class="place-status"
    >
      {{ statusLabels[place.status] || '来源记录待核实' }}
    </text>
    <view class="detail-scroll">
      <text
        v-if="place.notes"
        class="detail-description"
      >
        {{ place.notes }}
      </text>
      <text
        v-if="position && hasMapCoordinates(place)"
        class="detail-distance"
      >
        距你 {{ distance }} · 直线距离
      </text>
      <MapButton
        v-if="place.aliases?.length"
        class="aliases-toggle"
        @activate="$emit('update:aliases', !aliases)"
      >
        其他名称
        <MapIcon
          :name="aliases ? 'up' : 'chevron'"
          :size="13"
        />
      </MapButton>
      <text
        v-if="aliases"
        class="place-aliases"
      >
        {{ place.aliases.join(' · ') }}
      </text>
    </view>
    <text
      v-if="place.approximate"
      class="approximate-note"
    >
      {{ place.positionReview ? '门牌位置' : '图示位置' }} · 约略标注
    </text>
    <view class="detail-actions">
      <MapButton
        class="favorite-button"
        icon="star"
        :label="favorite ? '取消收藏当前地点' : '收藏当前地点'"
        :color="favorite ? '#9b7b56' : '#75838e'"
        :active="favorite"
        toggle
        @activate="$emit('favorite', place.id)"
      >
        {{ favorite ? '已收藏' : '收藏' }}
      </MapButton>
      <MapButton
        class="primary-action"
        icon="route"
        color="#fff"
        @activate="$emit('route')"
      >
        到这里去
      </MapButton>
    </view>
  </view>
</template>

<script setup>
import MapIcon from '../MapIcon.vue'
import MapButton from '../MapButton.vue'
import { hasMapCoordinates } from '@/utils/map'
import {
  PLACE_COLORS as colors,
  PLACE_ICONS as icons,
  PLACE_STATUS_LABELS as statusLabels
} from '@/utils/mapPresentation'

// 让面板的 scoped 样式在小程序中也能作用于 MapButton 及其插槽。
defineOptions({ options: { styleIsolation: 'shared' } })

defineProps({
  place: { type: Object, required: true },
  position: { type: Object, default: null },
  distance: { type: String, default: '' },
  favorite: Boolean,
  aliases: Boolean
})
defineEmits(['close', 'favorite', 'route', 'update:aliases'])
</script>

<style scoped lang="scss">
@use './mapPanel.scss';

.approximate-note {
  display: block;
  margin-top: 9px;
  font-size: 11px;
  color: #927849;
}
.place-detail {
  padding: 0 18px 18px;
  min-height: 0;
  overflow-y: auto;
}
.detail-heading {
  display: flex;
  align-items: center;
  gap: 12px;
}
.place-symbol {
  width: 46px;
  height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  flex-shrink: 0;
}
.detail-heading__body {
  flex: 1;
  min-width: 0;
}
.detail-title {
  display: block;
  font-weight: 750;
  font-size: 20px;
  line-height: 1.4;
}
.detail-category {
  display: block;
  font-size: 11px;
  color: $color-text-secondary;
  margin-top: 4px;
}
.detail-scroll {
  max-height: 130px;
  overflow-y: auto;
}
.detail-description {
  display: block;
  font-size: 12px;
  line-height: 1.8;
  color: $color-text-regular;
  margin-top: 12px;
}
.detail-distance {
  display: block;
  color: $brand-color;
  font-size: 12px;
  margin-top: 9px;
}
.aliases-toggle {
  justify-content: flex-start;
  font-size: 11px;
  color: $color-text-secondary;
  margin-top: 9px;
}
.place-aliases {
  display: block;
  font-size: 11px;
  line-height: 1.8;
  margin-top: 4px;
  color: $color-text-regular;
}
.place-status {
  display: block;
  margin-top: 10px;
  padding: 6px 9px;
  font-size: 11px;
  background: #fff7e9;
  color: #9b713d;
  border-radius: 7px;
}
.detail-actions {
  display: flex;
  gap: 14px;
  margin-top: 18px;
  align-items: stretch;
}
.favorite-button {
  padding: 0 18px;
  font-size: 12px;
  border: 1px solid $color-border;
  border-radius: 12px;
}
.detail-actions .primary-action {
  flex: 1;
}
@media (min-width: 900px) {
  .place-detail {
    padding: 22px;
  }
  .detail-title {
    font-size: 21px;
  }
  .detail-scroll {
    max-height: 270px;
  }
}
@media (max-height: 700px) and (max-width: 899px) {
  .detail-title {
    font-size: 17px;
  }
  .detail-description {
    margin-top: 7px;
  }
  .detail-actions {
    margin-top: 10px;
  }
}
</style>
