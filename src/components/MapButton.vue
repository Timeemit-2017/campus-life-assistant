<template>
  <button
    class="plain-button map-button"
    tabindex="0"
    :class="{ 'is-disabled': disabled, 'is-active': active, 'is-vertical': vertical }"
    :aria-label="label"
    :title="label"
    :aria-pressed="toggle ? active : undefined"
    :disabled="disabled"
    @tap="$emit('activate')"
  >
    <MapIcon
      v-if="icon"
      :name="icon"
      :size="size"
      :color="color"
    />
    <slot />
  </button>
</template>
<script setup>
import MapIcon from './MapIcon.vue'
defineOptions({ options: { virtualHost: true, styleIsolation: 'shared' } })
defineProps({
  label: String,
  icon: String,
  active: Boolean,
  toggle: Boolean,
  vertical: Boolean,
  disabled: Boolean,
  size: { type: Number, default: 21 },
  color: { type: String, default: '#48606d' }
})
defineEmits(['activate'])
</script>
<style scoped>
.map-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  line-height: 1.2;
  box-sizing: border-box;
}
.map-button.is-vertical {
  flex-direction: column;
  gap: 2px;
}
.map-button.is-disabled {
  opacity: 0.5;
}
</style>
