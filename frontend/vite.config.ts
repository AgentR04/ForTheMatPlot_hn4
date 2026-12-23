import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const api = process.env.API_URL ?? 'http://127.0.0.1:8000'

/** Lists the files a worker's phone needs without a connection. Read by public/sw.js. */
const offlineFiles: Plugin = {
  name: 'offline-files',
  generateBundle(_, bundle) {
    const files = new Set<string>()
    const add = (name: string) => {
      const chunk = bundle[name]
      if (files.has(name) || !chunk) return
      files.add(name)
      if (chunk.type !== 'chunk') return
      chunk.imports.forEach(add)
      chunk.viteMetadata?.importedCss.forEach(add)
      chunk.viteMetadata?.importedAssets.forEach(add)
    }
    for (const chunk of Object.values(bundle)) {
      if (chunk.type === 'chunk' && (chunk.isEntry || /\/src\/(worker|app)\/|qr-scanner/.test(chunk.facadeModuleId ?? chunk.name))) add(chunk.fileName)
    }
    for (const name of Object.keys(bundle)) if (name.endsWith('.woff2') || name.endsWith('.css')) add(name)
    this.emitFile({ type: 'asset', fileName: 'offline-files.json', source: JSON.stringify([...files].map((f) => `/${f}`)) })
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineFiles],
  // changeOrigin stays false: the server compares Origin with Host on writes.
  server: { port: 5173, strictPort: true, proxy: { '/api': { target: api, changeOrigin: false } } },
  preview: { port: 4173, proxy: { '/api': { target: api, changeOrigin: false } } },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
})
