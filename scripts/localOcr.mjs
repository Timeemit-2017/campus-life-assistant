import { execFile, spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { promisify } from 'node:util'
import { resolve } from 'node:path'

const MAX_BYTES = 8 * 1024 * 1024
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

function localRequest(req) {
  const { host, origin } = req.headers
  const scheme = req.socket.encrypted ? 'https://' : 'http://'
  return req.method === 'POST' && LOOPBACK.has(req.socket.remoteAddress) &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) && origin === scheme + host
}

async function buildEngine(cacheDir) {
  const windows = process.env.SystemRoot
  const framework = resolve(windows, 'Microsoft.NET/Framework64/v4.0.30319')
  const metadata = resolve(windows, 'System32/WinMetadata')
  const runtime = resolve(windows, 'Microsoft.NET/assembly/GAC_MSIL')
  const compiler = resolve(framework, 'csc.exe')
  const binary = resolve(cacheDir, 'localOcr.exe')
  const references = [
    'System.Web.Extensions.dll',
    ...['System.Runtime', 'System.Runtime.InteropServices.WindowsRuntime']
      .map(name => resolve(runtime, name, 'v4.0_4.0.0.0__b03f5f7f11d50a3a', name + '.dll')),
    resolve(runtime, 'System.Runtime.WindowsRuntime/v4.0_4.0.0.0__b77a5c561934e089/System.Runtime.WindowsRuntime.dll'),
    ...['Foundation', 'Media', 'Storage', 'Graphics', 'Globalization']
      .map(name => resolve(metadata, 'Windows.' + name + '.winmd'))
  ]
  await mkdir(cacheDir, { recursive: true })
  await promisify(execFile)(compiler, [
    '/nologo', '/out:' + binary, ...references.map(path => '/r:' + path),
    resolve(process.cwd(), 'scripts/localOcr.cs')
  ], { windowsHide: true, timeout: 10000 })
  return binary
}

function recognize(buffer, binary) {
  return new Promise((resolveText, reject) => {
    const process = spawn(binary, [], {
      windowsHide: true, timeout: 15000, stdio: ['pipe', 'pipe', 'ignore']
    })
    let result = ''
    process.stdout.setEncoding('utf8')
    process.stdout.on('data', chunk => { result += chunk })
    process.on('error', reject)
    process.stdin.on('error', reject)
    process.on('close', code => {
      if (code || !result.startsWith('[')) reject(new Error('OCR unavailable'))
      else resolveText(result)
    })
    process.stdin.end(buffer)
  })
}

// Only the Windows dev server can handle OCR. No routes are added to the production bundle.
export default function localOcr() {
  let busy = false
  return {
    name: 'campus-local-ocr',
    apply: 'serve',
    configureServer(server) {
      if (process.platform !== 'win32') return
      let binary
      server.middlewares.use('/__local-ocr', async (req, res) => {
        const send = (status, body = '') => {
          res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
          res.end(body)
        }
        if (!localRequest(req)) return send(403)
        if (busy) return send(429)
        const size = Number(req.headers['content-length'])
        if (!(size > 0 && size <= MAX_BYTES)) return send(413)
        if (!['image/png', 'image/jpeg'].includes(req.headers['content-type'])) return send(415)
        busy = true
        try {
          const chunks = []
          req.setTimeout(10000, () => req.destroy())
          for await (const chunk of req) chunks.push(chunk)
          const buffer = Buffer.concat(chunks)
          const header = buffer.subarray(0, 8).toString('hex')
          if (header !== '89504e470d0a1a0a' && !header.startsWith('ffd8ff')) return send(415)
          req.setTimeout(0)
          if (!binary) binary = await buildEngine(server.config.cacheDir)
          send(200, await recognize(buffer, binary))
        } catch {
          if (!res.destroyed) send(422)
        } finally {
          busy = false
        }
      })
    }
  }
}
