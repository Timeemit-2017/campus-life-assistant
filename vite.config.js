import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import localOcr from './scripts/localOcr.mjs'

export default defineConfig({
  plugins: [uni(), localOcr()],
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
