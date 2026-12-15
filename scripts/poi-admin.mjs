import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const assets = new Map([
  ['/', ['poi/index.html', 'text/html']],
  ['/editor.mjs', ['poi/editor.mjs', 'text/javascript']],
  ['/review.mjs', ['poi/review.mjs', 'text/javascript']],
  ['/src/utils/map.js', ['../src/utils/map.js', 'text/javascript']],
  ['/src/utils/placePinyin.js', ['../src/utils/placePinyin.js', 'text/javascript']],
  ['/xlsx.js', ['../node_modules/xlsx/dist/xlsx.full.min.js', 'text/javascript']],
  ['/vector-maps.json', ['../src/data/campus/vector-maps.json', 'application/json']]
])
for (const campus of ['siming', 'xiangan']) {
  assets.set('/' + campus + '.json', ['../src/data/campus/' + campus + '.json', 'application/json'])
  assets.set('/' + campus + '.svg', ['../src/static/maps/' + campus + '.svg', 'image/svg+xml'])
}

const server = createServer(async (req, res) => {
  const asset = assets.get(req.url)
  if (req.method !== 'GET' || !asset) return res.writeHead(404).end()
  try {
    const data = await readFile(new URL(asset[0], import.meta.url))
    res.writeHead(200, {
      'Content-Type': asset[1] + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'"
    })
    res.end(data)
  } catch {
    res.writeHead(500).end()
  }
})

const port = Number(process.argv[2] ?? 5208)
server.listen(port, '127.0.0.1', () => {
  process.stdout.write('校准工具：http://127.0.0.1:' + server.address().port + '/\n')
})
