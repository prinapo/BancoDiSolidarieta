import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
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
