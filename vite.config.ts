import { copyFileSync, mkdirSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The speech engine is served from our own site, so voice tests need no CDN.
const ort = 'node_modules/onnxruntime-web/dist/'
mkdirSync('public/ort', { recursive: true })
for (const f of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) copyFileSync(ort + f, 'public/ort/' + f)

export default defineConfig({
  base: './',
  define: { __BUILT__: JSON.stringify(new Date().toISOString()) },
  resolve: {
    // Plain CPU build: about half the size of the default WebGPU one.
    alias: { 'onnxruntime-web/webgpu': 'onnxruntime-web/wasm' },
  },
  worker: { format: 'es' },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        id: './', name: 'Archer Drill', short_name: 'Archer Drill',
        description: 'Learn and drill PA-28-181 Archer III emergency procedures, offline.',
        start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
        background_color: '#efece4', theme_color: '#a3222c',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Without these a new version waits until every tab of the app is closed.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The voice engine is only stored once someone installs voice.
        globIgnores: ['ort/**', '**/ort-wasm*'],
        maximumFileSizeToCacheInBytes: 5_000_000,
        runtimeCaching: [{
          urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.includes('/ort/'),
          handler: 'CacheFirst',
          options: { cacheName: 'voice-engine' },
        }],
      },
    }),
  ],
})
