import { computed, getCurrentInstance, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const MAX_SCALE = 12

export function useAtlasViewport(props, emit) {
  const instance = getCurrentInstance()
  const viewportId = `campus-atlas-${instance.uid}`
  const width = ref(600)
  const height = ref(480)
  const scale = ref(1)
  const offset = ref({ x: 0, y: 0 })

  const baseWidth = computed(() =>
    Math.max(width.value, (height.value * props.meta.source.width) / props.meta.source.height)
  )
  const baseHeight = computed(
    () => (baseWidth.value * props.meta.source.height) / props.meta.source.width
  )
  const sheetStyle = computed(() => ({
    width: baseWidth.value * scale.value + 'px',
    height: baseHeight.value * scale.value + 'px',
    left: offset.value.x + 'px',
    top: offset.value.y + 'px'
  }))
  const focusCenter = computed(() => ({
    x: (props.insets.left + width.value - props.insets.right) / 2,
    y: (props.insets.top + height.value - props.insets.bottom) / 2
  }))

  function boundOffset(x, y, value = scale.value) {
    const scaledWidth = baseWidth.value * value
    const scaledHeight = baseHeight.value * value
    // A finite map still needs room to center edge destinations beside panels.
    const center = focusCenter.value
    return {
      x: Math.max(center.x - scaledWidth, Math.min(center.x, x)),
      y: Math.max(center.y - scaledHeight, Math.min(center.y, y))
    }
  }
  function reset() {
    scale.value = 1
    offset.value = boundOffset(0, 0)
  }
  function zoom(factor, x = focusCenter.value.x, y = focusCenter.value.y) {
    const nextScale = Math.max(1, Math.min(MAX_SCALE, scale.value * factor))
    const ratio = nextScale / scale.value
    offset.value = boundOffset(
      x - (x - offset.value.x) * ratio,
      y - (y - offset.value.y) * ratio,
      nextScale
    )
    scale.value = nextScale
  }
  function focus(place, targetScale = null) {
    if (!Number.isFinite(place?.x) || !Number.isFinite(place?.y)) return
    scale.value = targetScale ?? Math.max(scale.value, 1.8)
    offset.value = boundOffset(
      focusCenter.value.x - place.x * baseWidth.value * scale.value,
      focusCenter.value.y - place.y * baseHeight.value * scale.value
    )
  }
  function overview() {
    if (props.initialPoint) focus(props.initialPoint, 1)
    else reset()
  }
  function fitPoints(points) {
    const valid = points.filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y))
    if (valid.length < 2) {
      if (valid[0]) focus(valid[0])
      return
    }
    const xs = valid.map((point) => point.x)
    const ys = valid.map((point) => point.y)
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    const availableWidth = Math.max(100, width.value - props.insets.left - props.insets.right - 90)
    const availableHeight = Math.max(
      100,
      height.value - props.insets.top - props.insets.bottom - 90
    )
    const fit = Math.min(
      availableWidth / Math.max(1, (maxX - minX) * baseWidth.value),
      availableHeight / Math.max(1, (maxY - minY) * baseHeight.value)
    )
    focus({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, Math.max(1, Math.min(4, fit)))
  }

  watch(scale, (value) => emit('zoom-change', value))
  watch(
    () => props.geoPoint,
    (point) => {
      if (props.following && point) focus(point)
    }
  )
  watch(
    () => props.following,
    (following) => {
      if (following && props.geoPoint) focus(props.geoPoint)
    }
  )

  let drag = null
  let moved = false
  let pinch = null
  let viewportBox = { left: 0, top: 0 }
  let viewportElement = null
  function refreshBox(e) {
    if (viewportElement) viewportBox = viewportElement.getBoundingClientRect()
    else if (e.currentTarget?.getBoundingClientRect)
      viewportBox = e.currentTarget.getBoundingClientRect()
    else
      uni
        .createSelectorQuery()
        .in(instance.proxy)
        .select('#' + viewportId)
        .boundingClientRect((rect) => {
          if (rect) viewportBox = rect
        })
        .exec()
  }
  function mouseStart(e) {
    if (e.button !== 0) return
    refreshBox(e)
    moved = false
    drag = { x: e.clientX, y: e.clientY, ox: offset.value.x, oy: offset.value.y }
  }
  function mouseMove(e) {
    if (!drag) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (Math.abs(dx) + Math.abs(dy) > 5) {
      moved = true
      emit('interact')
    }
    offset.value = boundOffset(drag.ox + dx, drag.oy + dy)
  }
  function touchStart(e) {
    refreshBox(e)
    moved = false
    if (e.touches.length === 2) {
      drag = null
      pinch = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      )
    } else if (e.touches.length) {
      const touch = e.touches[0]
      drag = { x: touch.clientX, y: touch.clientY, ox: offset.value.x, oy: offset.value.y }
    }
  }
  function touchMove(e) {
    if (e.touches.length === 2 && pinch) {
      const [first, second] = e.touches
      const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
      emit('interact')
      zoom(
        distance / pinch,
        (first.clientX + second.clientX) / 2 - viewportBox.left,
        (first.clientY + second.clientY) / 2 - viewportBox.top
      )
      pinch = distance
      moved = true
    } else if (e.touches.length === 1) mouseMove(e.touches[0])
  }
  function endDrag() {
    drag = null
    pinch = null
  }
  function selectPin(pin) {
    if (!moved) emit('select', pin)
    moved = false
  }
  /** 供日程图层等额外可点击元素复用“拖动后不触发点击”的判断。 */
  function takeMoved() {
    const value = moved
    moved = false
    return value
  }
  function onWheel(e) {
    e.preventDefault()
    refreshBox(e)
    emit('interact')
    zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - viewportBox.left, e.clientY - viewportBox.top)
  }
  function onKey(e) {
    const steps = {
      ArrowLeft: [70, 0],
      ArrowRight: [-70, 0],
      ArrowUp: [0, 70],
      ArrowDown: [0, -70]
    }
    if (steps[e.key]) {
      e.preventDefault()
      emit('interact')
      offset.value = boundOffset(offset.value.x + steps[e.key][0], offset.value.y + steps[e.key][1])
    }
    if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      zoom(1.5)
    }
    if (e.key === '-') {
      e.preventDefault()
      zoom(1 / 1.5)
    }
  }
  function measure(preserveFocus = false) {
    uni
      .createSelectorQuery()
      .in(instance.proxy)
      .select('#' + viewportId)
      .boundingClientRect((rect) => {
        if (!rect) return
        let focused = null
        if (props.following && props.geoPoint) focused = props.geoPoint
        else if (props.focusSelection || preserveFocus) {
          focused = props.places.find((place) => place.id === props.selectedId)
        }
        width.value = rect.width
        height.value = rect.height
        viewportBox = rect
        reset()
        if (focused) focus(focused)
        else overview()
      })
      .exec()
  }
  function resize() {
    nextTick(() => measure(true))
  }
  watch(
    () => props.meta,
    () => {
      nextTick(() => measure())
    }
  )
  watch(
    () => props.insets,
    () => {
      if (props.following && props.geoPoint) nextTick(() => focus(props.geoPoint))
    },
    { deep: true }
  )
  // uni-view's H5 adapter drops wheel deltas and mouse buttons. Touch uses uni-app.
  const desktopEvents = {
    mousedown: mouseStart,
    mousemove: mouseMove,
    mouseup: endDrag,
    mouseleave: endDrag,
    wheel: onWheel,
    keydown: onKey
  }
  onMounted(() => {
    measure()
    uni.onWindowResize(resize)
    // #ifdef H5
    viewportElement = document.getElementById(viewportId)
    for (const [event, handler] of Object.entries(desktopEvents))
      viewportElement?.addEventListener(event, handler, { passive: false })
    // #endif
  })
  onUnmounted(() => {
    uni.offWindowResize(resize)
    // #ifdef H5
    for (const [event, handler] of Object.entries(desktopEvents))
      viewportElement?.removeEventListener(event, handler)
    // #endif
  })

  return {
    viewportId,
    width,
    height,
    scale,
    offset,
    baseWidth,
    baseHeight,
    sheetStyle,
    focus,
    zoom,
    overview,
    fitPoints,
    touchStart,
    touchMove,
    endDrag,
    selectPin,
    takeMoved
  }
}
