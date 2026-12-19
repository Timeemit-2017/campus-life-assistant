import { computed, getCurrentInstance, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'

const MIN_SCALE = 0.35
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
    return {
      x: scaledWidth <= width.value
        ? (width.value - scaledWidth) / 2
        : Math.max(width.value - scaledWidth, Math.min(0, x)),
      y: scaledHeight <= height.value
        ? (height.value - scaledHeight) / 2
        : Math.max(height.value - scaledHeight, Math.min(0, y))
    }
  }
  function zoom(factor, x = focusCenter.value.x, y = focusCenter.value.y) {
    const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale.value * factor))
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
    const x = place.x * baseWidth.value * scale.value
    const y = place.y * baseHeight.value * scale.value
    const ideal = boundOffset(focusCenter.value.x - x, focusCenter.value.y - y)
    // 只在目的地落入面板下方时，额外平移到就近的可见边界。
    const keepVisible = (offset, point, start, end) =>
      Math.max(start + 24 - point, Math.min(end - 24 - point, offset))
    offset.value = {
      x: keepVisible(ideal.x, x, props.insets.left, width.value - props.insets.right),
      y: keepVisible(ideal.y, y, props.insets.top, height.value - props.insets.bottom)
    }
  }
  function overview() {
    const center = props.initialPoint || { x: 0.5, y: 0.5 }
    scale.value = 1
    offset.value = boundOffset(
      width.value / 2 - center.x * baseWidth.value,
      height.value / 2 - center.y * baseHeight.value
    )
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
    if (props.route?.length) {
      // 路线两端都要露出，不能为了铺满底图把终点推到浮层下方。
      scale.value = Math.min(4, fit)
      offset.value = {
        x: focusCenter.value.x - (minX + maxX) / 2 * baseWidth.value * scale.value,
        y: focusCenter.value.y - (minY + maxY) / 2 * baseHeight.value * scale.value
      }
      return
    }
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
  let multiTouchSequence = false
  let blockLongPressUntil = 0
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
  function blockLongPress(duration = 800) {
    blockLongPressUntil = Date.now() + duration
  }
  function touchStart(e) {
    refreshBox(e)
    moved = false
    if (e.touches.length >= 2) {
      // 双指一开始就视为手势，避免缩放过程中误触发 pin 的长按记账或点击。
      multiTouchSequence = true
      blockLongPress()
      moved = true
      drag = null
      pinch = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      )
    } else if (e.touches.length) {
      if (multiTouchSequence) moved = true
      const touch = e.touches[0]
      drag = { x: touch.clientX, y: touch.clientY, ox: offset.value.x, oy: offset.value.y }
    }
  }
  function touchMove(e) {
    if (e.touches.length >= 2 && pinch) {
      multiTouchSequence = true
      blockLongPress()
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
  /** 把一次松手的触摸点换算成视口内坐标与底图归一化坐标。 */
  function blankTapPayload(e) {
    const touch = e?.changedTouches?.[0] || e
    const clientX = touch?.clientX ?? e?.detail?.x
    const clientY = touch?.clientY ?? e?.detail?.y
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null
    const sheetWidth = baseWidth.value * scale.value
    const sheetHeight = baseHeight.value * scale.value
    if (sheetWidth <= 0 || sheetHeight <= 0) return null
    const x = clientX - viewportBox.left
    const y = clientY - viewportBox.top
    const nx = (x - offset.value.x) / sheetWidth
    const ny = (y - offset.value.y) / sheetHeight
    // 落在底图覆盖范围之外（图外的留白）不算一次有效选点
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return null
    // clientX/clientY 供固定定位的操作层锚定到点击位置
    return { x, y, clientX, clientY, nx, ny }
  }
  /** 把归一化底图坐标换算成屏幕坐标，供操作气泡定位并画出尖角。 */
  function anchorForPoint(point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null
    if (viewportElement) refreshBox()
    const sheetWidth = baseWidth.value * scale.value
    const sheetHeight = baseHeight.value * scale.value
    const x = offset.value.x + point.x * sheetWidth
    const y = offset.value.y + point.y * sheetHeight
    return {
      x,
      y,
      nx: point.x,
      ny: point.y,
      clientX: viewportBox.left + x,
      clientY: viewportBox.top + y
    }
  }
  // 标记会阻止 tap 冒泡。不要在 mouseup/touchend 时提前弹出空白选点。
  function tapBlank(e) {
    if (moved || pinch || multiTouchSequence || Date.now() < blockLongPressUntil) return
    const point = blankTapPayload(e)
    if (point) emit('tap-blank', point)
  }
  function longPressBlank(e) {
    if (moved || pinch || multiTouchSequence || Date.now() < blockLongPressUntil) return
    const point = blankTapPayload(e)
    if (point) emit('nearby', point)
    moved = true
  }
  function endDrag(e) {
    drag = null
    pinch = null
    const remaining = e?.touches?.length ?? 0
    // 多指手势结束后继续屏蔽一小段时间，防止抬指时残留的 tap/longpress 落到图钉上。
    if (multiTouchSequence) {
      blockLongPress()
      if (remaining === 0) multiTouchSequence = false
    }
  }
  // 拖动或长按后，所有图层都应忽略紧随其后的点击。
  function handleTap(event, item) {
    if (moved || pinch || multiTouchSequence || Date.now() < blockLongPressUntil) return
    emit(event, item, anchorForPoint(item))
  }
  function longPressPin(pin) {
    if (moved || pinch || multiTouchSequence || Date.now() < blockLongPressUntil) return
    emit('longpress', pin)
    moved = true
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
        // Cached tabs and the vector layer behind a native map have no layout.
        // Keep the last usable dimensions until the map is visible again.
        if (!rect || rect.width <= 0 || rect.height <= 0) return
        let focused = null
        if (props.following && props.geoPoint) focused = props.geoPoint
        else if (props.selectedOverlayId) {
          focused = props.overlayPins.find((pin) => pin.id === props.selectedOverlayId)
        } else if (props.focusSelection || preserveFocus) {
          focused = props.billGroups.find((place) => place.id === props.selectedId) ||
            props.places.find((place) => place.id === props.selectedId)
        }
        width.value = rect.width
        height.value = rect.height
        viewportBox = rect
        if (focused) focus(focused, 1.8)
        else overview()
        emit('viewport-ready')
      })
      .exec()
  }
  function resize() {
    nextTick(() => measure(true))
  }
  onShow(resize)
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
    anchorForPoint,
    tapBlank,
    longPressBlank,
    touchStart,
    touchMove,
    endDrag,
    handleTap,
    longPressPin
  }
}
