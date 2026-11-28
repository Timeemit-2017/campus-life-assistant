import { getCurrentScope, onScopeDispose, ref } from 'vue'
import { locationErrorMessage, normalizeLocation } from '../utils/map'

export function useCampusLocation() {
  const position = ref(null)
  const status = ref('idle')
  const error = ref('')
  const mode = ref(null)
  let generation = 0
  let cleanup = null
  let nativeWatchToken = null

  function release() {
    const dispose = cleanup
    cleanup = null
    dispose?.()
  }
  function stop() {
    generation++
    release()
    position.value = null
    status.value = 'idle'
    error.value = ''
    mode.value = null
  }
  function fail(token, message) {
    if (token !== generation) return
    generation++
    release()
    position.value = null
    status.value = 'error'
    error.value = message
    mode.value = null
  }
  function accept(token, raw, crs, tracking = true) {
    if (token !== generation) return false
    const point = normalizeLocation(raw, crs)
    if (!point) {
      fail(token, '设备返回的位置无效，请重新定位。')
      return false
    }
    position.value = point
    status.value = tracking ? 'tracking' : 'idle'
    error.value = ''
    return true
  }
  function start() {
    if (status.value === 'locating' || status.value === 'tracking') return
    stop()
    const token = generation
    status.value = 'locating'
    // #ifdef H5
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      fail(token, '请使用 HTTPS 页面或本机 localhost 打开后定位。')
      return
    }
    const geolocation = typeof navigator !== 'undefined' ? navigator.geolocation : null
    if (!geolocation?.watchPosition) {
      fail(token, '当前浏览器不支持定位，请使用系统浏览器打开。')
      return
    }
    try {
      mode.value = 'continuous'
      const id = geolocation.watchPosition(
        (result) => accept(token, result, 'WGS84'),
        (cause) => fail(token, locationErrorMessage(cause)),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
      )
      // A synchronous platform failure can precede returning the watch ID.
      if (token !== generation) geolocation.clearWatch(id)
      else {
        const onVisibility = () => {
          if (document.hidden) stop()
        }
        if (typeof document !== 'undefined')
          document.addEventListener('visibilitychange', onVisibility)
        cleanup = () => {
          geolocation.clearWatch(id)
          if (typeof document !== 'undefined')
            document.removeEventListener('visibilitychange', onVisibility)
        }
      }
    } catch (cause) {
      fail(token, locationErrorMessage(cause))
    }
    return
    // #endif
    // #ifndef H5
    if (typeof uni === 'undefined' || typeof uni.getLocation !== 'function') {
      fail(token, '当前设备不支持定位。')
      return
    }
    const api = uni
    const canTrack =
      ['startLocationUpdate', 'stopLocationUpdate', 'onLocationChange', 'offLocationChange'].every(
        (name) => typeof api[name] === 'function'
      ) &&
      (typeof api.canIUse !== 'function' || api.canIUse('startLocationUpdate'))
    mode.value = 'single'
    api.getLocation({
      type: 'gcj02',
      isHighAccuracy: true,
      success(result) {
        if (!accept(token, result, 'GCJ02', false) || !canTrack) return
        const onChange = (value) => accept(token, value, 'GCJ02')
        const onError = (cause) => fail(token, locationErrorMessage(cause))
        api.onLocationChange(onChange)
        if (
          typeof api.onLocationChangeError === 'function' &&
          typeof api.offLocationChangeError === 'function'
        )
          api.onLocationChangeError(onError)
        nativeWatchToken = token
        cleanup = () => {
          api.offLocationChange(onChange)
          api.offLocationChangeError?.(onError)
          nativeWatchToken = null
          api.stopLocationUpdate({ fail() {} })
        }
        status.value = 'locating'
        api.startLocationUpdate({
          type: 'gcj02',
          success() {
            if (token !== generation) {
              if (nativeWatchToken === null) api.stopLocationUpdate({ fail() {} })
              return
            }
            mode.value = 'continuous'
            status.value = 'tracking'
          },
          fail() {
            if (token !== generation) return
            release()
            mode.value = 'single'
            status.value = 'idle'
            error.value = '已获取位置，持续更新未开启；点击定位可刷新。'
          }
        })
      },
      fail: (cause) => fail(token, locationErrorMessage(cause))
    })
    // #endif
  }
  if (getCurrentScope()) onScopeDispose(stop)
  return { position, status, error, mode, start, stop }
}
