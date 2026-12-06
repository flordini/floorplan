import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

export default defineConfig({
  base: './',
  plugins: [react(), {
    name: 'offline-shell',
    generateBundle(_options, bundle) {
      const assets = ['.', 'index.html', 'icon.svg', ...Object.keys(bundle)]
      const worker = readFileSync(new URL('./src/offline.js', import.meta.url), 'utf8')
      const revision = createHash('sha256').update(Object.keys(bundle).join('|')).update(worker)
        .update(readFileSync(new URL('./index.html', import.meta.url)))
        .update(readFileSync(new URL('./public/icon.svg', import.meta.url))).digest('hex').slice(0, 16)
      this.emitFile({ type: 'asset', fileName: 'offline.js', source:
        'const revision = ' + JSON.stringify(revision) + '\nconst assets = ' + JSON.stringify(assets) + '\n' + worker })
    },
  }],
})
