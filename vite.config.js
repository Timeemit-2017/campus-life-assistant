import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import localOcr from './scripts/localOcr.mjs'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { buildBookmark } from './scripts/xmuBookmark.mjs'

// 保留 .user.js 后缀，方便脚本管理器识别；不打入微信主包。
const scriptName = 'xmu-jw-ics.user.js'
const scriptPath = resolve(__dirname, 'docs/userscript', scriptName)
const timetableScript = {
  name: 'xmu-timetable-userscript',
  configureServer(server) {
    server.middlewares.use('/' + scriptName, (_req, res) => {
      res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
      res.end(readFileSync(scriptPath))
    })
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: scriptName, source: readFileSync(scriptPath) })
  }
}

export default defineConfig({
  plugins: [uni(), localOcr(), process.env.UNI_PLATFORM === 'h5' && timetableScript, {
    name: 'xmu-bookmark',
    async config() {
      return { define: { __XMU_BOOKMARK__: JSON.stringify(await buildBookmark()) } }
    }
  }],
  build: process.env.UNI_PLATFORM === 'h5' ? {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/data/campus/')) return 'campus-data'
          if (id.includes('/node_modules/xlsx/')) return 'workbook'
        }
      }
    }
  } : {},
  server: {
    host: '0.0.0.0',
    port: 5173
  }
})
