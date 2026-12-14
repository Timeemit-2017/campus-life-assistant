<template>
  <view
    :id="wheelId"
    class="time-wheel"
    role="spinbutton"
    :aria-label="label"
    :aria-valuetext="activeText"
    @touchstart="onTouchStart"
    @touchmove.stop.prevent="onTouchMove"
    @touchend="onTouchEnd"
    @touchcancel="onTouchEnd"
  >
    <view class="time-wheel__highlight" />
    <view
      v-for="slot in slots"
      :key="slot.key"
      class="time-wheel__item"
      :class="{ 'is-active': slot.active, 'is-animating': animating && !dragging }"
      :style="slot.style"
      @tap.stop="onItemTap(slot)"
    >
      {{ slot.text }}
    </view>
  </view>
</template>

<script setup>
import { computed, getCurrentInstance, onMounted, onUnmounted, ref, watch } from 'vue'

defineOptions({ options: { styleIsolation: 'shared' } })

const props = defineProps({
  items: { type: Array, required: true },
  modelValue: { type: String, default: '' },
  label: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'change'])

const ITEM_HEIGHT = 34
const ANIMATION_MS = 180
const instance = getCurrentInstance()
const wheelId = `time-wheel-${instance.uid}`

const pos = ref(0)
const dragging = ref(false)
const animating = ref(false)
let justDragged = false
let dragStartY = 0
let dragStartPos = 0
let dragMoved = false
let animationTimer = null

const count = computed(() => props.items.length)
const modulo = (value) =>
  count.value > 0 ? ((value % count.value) + count.value) % count.value : 0
const indexOfValue = (value) => {
  const index = props.items.indexOf(String(value ?? ''))
  return index >= 0 ? index : 0
}
const base = computed(() => Math.round(pos.value))
const activeText = computed(() => props.items[modulo(base.value)] || '')

const slots = computed(() => {
  if (!count.value) return []
  const current = base.value
  const list = []
  for (let offset = -3; offset <= 3; offset += 1) {
    const index = current + offset
    const distance = Math.abs(index - pos.value)
    list.push({
      key: index,
      index,
      text: props.items[modulo(index)],
      active: index === current,
      style: {
        transform: `translateY(-50%) translateY(${(index - pos.value) * ITEM_HEIGHT}px)`,
        opacity: distance > 2.4 ? 0 : Math.max(0.28, 1 - distance * 0.28)
      }
    })
  }
  return list
})

function clearAnimationTimer() {
  if (animationTimer) clearTimeout(animationTimer)
  animationTimer = null
}
function emitValue() {
  const value = props.items[modulo(base.value)]
  if (value === undefined) return
  if (value !== props.modelValue) {
    emit('update:modelValue', value)
    emit('change', value)
  }
}
function moveTo(target) {
  clearAnimationTimer()
  animating.value = true
  pos.value = target
  emitValue()
  animationTimer = setTimeout(() => {
    animating.value = false
    animationTimer = null
  }, ANIMATION_MS + 30)
}
function step(direction) {
  moveTo(Math.round(pos.value) + direction)
}
function onTouchStart(e) {
  const touch = e.touches?.[0]
  if (!touch) return
  clearAnimationTimer()
  dragging.value = true
  animating.value = false
  dragStartY = touch.clientY
  dragStartPos = pos.value
  dragMoved = false
}
function onTouchMove(e) {
  if (!dragging.value) return
  const touch = e.touches?.[0] || e.changedTouches?.[0]
  if (!touch) return
  const delta = touch.clientY - dragStartY
  if (Math.abs(delta) > 3) dragMoved = true
  pos.value = dragStartPos - delta / ITEM_HEIGHT
}
function onTouchEnd() {
  if (!dragging.value) return
  dragging.value = false
  if (dragMoved) {
    justDragged = true
    setTimeout(() => {
      justDragged = false
    }, 60)
  }
  moveTo(Math.round(pos.value))
}
function onItemTap(slot) {
  if (justDragged || dragging.value) return
  moveTo(slot.index)
}

// H5 桌面端补充鼠标拖动与滚轮支持（uni-view 适配层会丢 wheel delta 和鼠标按键）
let rootElement = null
function onMouseDown(e) {
  if (e.button !== 0) return
  clearAnimationTimer()
  dragging.value = true
  animating.value = false
  dragStartY = e.clientY
  dragStartPos = pos.value
  dragMoved = false
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', onMouseUp)
}
function onMouseMove(e) {
  if (!dragging.value) return
  const delta = e.clientY - dragStartY
  if (Math.abs(delta) > 3) dragMoved = true
  pos.value = dragStartPos - delta / ITEM_HEIGHT
}
function onMouseUp() {
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
  if (!dragging.value) return
  dragging.value = false
  if (dragMoved) {
    justDragged = true
    setTimeout(() => {
      justDragged = false
    }, 60)
  }
  moveTo(Math.round(pos.value))
}
let lastWheelAt = 0
function onWheel(e) {
  e.preventDefault()
  const now = Date.now()
  if (now - lastWheelAt < 60) return
  lastWheelAt = now
  step(e.deltaY > 0 ? 1 : -1)
}

watch(
  () => props.modelValue,
  (value) => {
    if (dragging.value) return
    const index = indexOfValue(value)
    if (modulo(Math.round(pos.value)) !== index) {
      animating.value = false
      pos.value = index
    }
  },
  { immediate: true }
)
watch(
  () => props.items,
  () => {
    if (!dragging.value) pos.value = indexOfValue(props.modelValue)
  }
)

onMounted(() => {
  // #ifdef H5
  rootElement = document.getElementById(wheelId)
  rootElement?.addEventListener('wheel', onWheel, { passive: false })
  rootElement?.addEventListener('mousedown', onMouseDown)
  // #endif
})
onUnmounted(() => {
  clearAnimationTimer()
  // #ifdef H5
  rootElement?.removeEventListener('wheel', onWheel)
  rootElement?.removeEventListener('mousedown', onMouseDown)
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
  // #endif
})
</script>

<style scoped lang="scss">
.time-wheel {
  position: relative;
  width: 64px;
  height: 170px;
  overflow: hidden;
  user-select: none;
  touch-action: none;
  cursor: grab;
  mask-image: linear-gradient(180deg, transparent 0, #000 22%, #000 78%, transparent 100%);
  -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 22%, #000 78%, transparent 100%);
  &:active {
    cursor: grabbing;
  }
}
.time-wheel__highlight {
  position: absolute;
  left: 4px;
  right: 4px;
  top: 50%;
  height: 34px;
  transform: translateY(-50%);
  border-radius: 10px;
  background: $brand-color-light;
  pointer-events: none;
}
.time-wheel__item {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 34px;
  line-height: 34px;
  text-align: center;
  font-size: 15px;
  font-weight: 600;
  color: $color-text-regular;
  font-variant-numeric: tabular-nums;
  pointer-events: auto;
  &.is-animating {
    transition: transform 0.18s cubic-bezier(0.22, 0.8, 0.28, 1), opacity 0.18s ease;
  }
  &.is-active {
    font-size: 18px;
    font-weight: 750;
    color: $brand-deep;
  }
}
</style>
