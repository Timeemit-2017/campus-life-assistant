<template>
  <image
    :src="uri"
    class="map-icon"
    :class="{ 'map-icon-adaptive': color !== '#fff' && color !== '#ffffff' }"
    mode="aspectFit"
    :style="{ width: size + 'px', height: size + 'px' }"
    aria-hidden="true"
  />
</template>
<script setup>
import { computed } from 'vue'
const props = defineProps({
  name: String,
  filled: Boolean,
  size: { type: Number, default: 22 },
  color: { type: String, default: '#48606d' }
})
const paths = {
  wallet: '<rect width="18" height="15" x="3" y="5" rx="2"/><path d="M21 10h-5a2 2 0 0 0 0 4h5M7 5V3h9v2"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0"/>',
  cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  flag: '<path d="M4 22V4c5-5 11 5 16 0v11c-5 5-11-5-16 0"/>',
  book: '<path d="M12 7v14M2 4h6a4 4 0 0 1 4 4 4 4 0 0 1 4-4h6v15h-6a4 4 0 0 0-4 2 4 4 0 0 0-4-2H2z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  target:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  route: '<circle cx="6" cy="18" r="2"/><path d="M6 16V8a3 3 0 0 1 3-3h9m-4-4 4 4-4 4"/>',
  layers: '<path d="m12 3 10 6-10 6L2 9Z"/><path d="m2 13 10 6 10-6M2 17l10 6 10-6"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"/>',
  pin: '<path d="M12 22s7-6 7-13A7 7 0 1 0 5 9c0 7 7 13 7 13Z"/><circle cx="12" cy="9" r="2.4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15 8-2 5-5 3 3-6Z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1"/>',
  walk: '<circle cx="14" cy="4" r="2"/><path d="m7 21 3-7-1-4-3 4m3-4 4-3 3 5 4 2m-9 0 4 3 1 5"/>',
  school: '<path d="m2 9 10-6 10 6M4 9v12h16V9M9 21v-6h6v6M8 10h.1M16 10h.1"/>',
  food: '<path d="M5 3v7m3-7v7M2 3v7a3 3 0 0 0 6 0M5 13v8M17 3c-4 3-4 8 0 9V3Zm0 9v9"/>',
  bed: '<path d="M3 18v3m18-3v3M3 10v8h18v-8M3 14h18M6 10V5h12v5M5 10h6v4m2-4h6v4"/>',
  bus: '<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 11h16M8 19v2m8-2v2M8 15h.1m8 0h.1"/>',
  sport:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5 5c9 3 9 11 14 14M19 5C10 8 10 16 5 19"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8 14h2M14 14h2"/>'
}
const uri = computed(
  () =>
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${props.filled ? props.color : 'none'}" stroke="${props.color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[props.name] || paths.pin}</svg>`
    )
)
</script>

<style scoped>
.map-icon {
  display: block;
  flex-shrink: 0;
}
</style>
<style scoped>
.theme-dark .map-icon-adaptive {
  filter: brightness(1.8) saturate(.75);
}
</style>
