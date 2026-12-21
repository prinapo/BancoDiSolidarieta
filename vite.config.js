import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'
import { VitePWA } from 'vite-plugin-pwa'
import { themeColors, themeColorsDark } from './scripts/theme-colors.mjs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

function themeHtmlPlugin() {
  return {
    name: 'banco-theme-html',
    transformIndexHtml(html) {
      return html
        .replaceAll('%THEME_COLOR%', themeColors.primary)
        .replaceAll('%THEME_COLOR_DARK%', themeColorsDark.primary)
        .replaceAll('%BACKGROUND_COLOR%', themeColors.background)
    }
  }
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  plugins: [
    vue({ template: { transformAssetUrls } }),
    quasar(),
    themeHtmlPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Banco di Solidarietà',
        short_name: 'Banco',
        description: 'Portale del banco di solidarietà: assistiti, volontari, distribuzioni e prenotazioni.',
        lang: 'it',
        theme_color: themeColors.primary,
        background_color: themeColors.background,
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/banco-api\//, /^\/admin\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Le risposte autenticate non vanno mai servite da cache.
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/api/') ||
              url.pathname.startsWith('/banco-api/') ||
              url.hostname.startsWith('api'),
            handler: 'NetworkOnly'
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      src: fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    host: '0.0.0.0',
    port: 9030,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8057',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  },
  build: {
    outDir: 'dist/spa'
  }
})
