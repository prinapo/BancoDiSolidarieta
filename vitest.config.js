import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      src: fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    // I test E2E usano Playwright e non devono essere caricati da Vitest.
    include: ['tests/unit/**/*.spec.js'],
    environment: 'node'
  }
})
