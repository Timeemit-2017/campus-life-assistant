import test from 'node:test'
import assert from 'node:assert/strict'
import { matchCampusPlaces, projectRoute } from '../src/utils/onlineMap.js'
import { main } from '../uniCloud-aliyun/cloudfunctions/campus-map/index.js'

const bounds = { west: 118, east: 118.2, north: 24.5, south: 24.4 }
const origin = { lng: 118.091, lat: 24.432 }
const destination = { lng: 118.095, lat: 24.433 }

test('在线候选只提示附近已核对的地点，不改写 POI', () => {
  const campus = Object.freeze({ id: 42, name: '教学楼', ...origin })
  const results = [{ name: '书店', location: '118.0911,24.432' }, { name: '校外', location: '118.4,24.7' }]
  const choices = matchCampusPlaces(results, [campus])
  assert.deepEqual(choices, [{ id: 42, name: '教学楼', source: '书店' }])
})

test('路线投影拒绝越界路径，避免在校内地图上画错误连线', () => {
  const data = { meters: 300, seconds: 199, lines: ['118.091,24.432;118.31,24.433'] }
  assert.throws(() => projectRoute(data, bounds, origin, destination), /超出/)
})

test('地图云函数拒绝匿名查询；模拟骑行只发送必要参数', async t => {
  let request
  const old = process.env.AMAP_WEB_KEY
  process.env.AMAP_WEB_KEY = 'mock'
  globalThis.uniCloud = {
    callFunction: async () => ({ result: { code: 0, data: { openid: 'mock' } } }),
    httpclient: {
      async request(url, options) {
        request = { url, fields: Object.keys(options.data).sort() }
        const path = { distance: '450', cost: { duration: '181' }, steps: [{ polyline: '118.092,24.432;118.094,24.433' }] }
        return { data: { status: '1', route: { paths: [path] } } }
      }
    }
  }
  t.after(() => {
    delete globalThis.uniCloud
    if (old === undefined) delete process.env.AMAP_WEB_KEY
    else process.env.AMAP_WEB_KEY = old
  })
  const event = { action: 'bike', origin, destination, note: '不发送备注' }
  assert.equal((await main(event)).code, 401)
  assert.equal(request, undefined)
  const { data } = await main({ ...event, code: 'mock' })
  assert.match(request.url, /direction\/bicycling$/)
  assert.deepEqual(request.fields, ['destination', 'key', 'origin', 'show_fields'])
  const route = projectRoute(data, bounds, origin, destination)
  assert.equal(route.points.length, 4)
  assert.equal(route.minutes, 4)
})
