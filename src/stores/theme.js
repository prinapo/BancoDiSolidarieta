import { defineStore } from 'pinia'
import { Dark } from 'quasar'
import {
  THEME_SYSTEM_QUERY,
  readThemeMode,
  resolveTheme,
  writeThemeMode
} from 'src/utils/themePreference'

let mediaQuery = null
let mediaListener = null

function detachSystemListener() {
  if (!mediaQuery || !mediaListener) return
  if (typeof mediaQuery.removeEventListener === 'function') {
    mediaQuery.removeEventListener('change', mediaListener)
  } else if (typeof mediaQuery.removeListener === 'function') {
    mediaQuery.removeListener(mediaListener)
  }
  mediaQuery = null
  mediaListener = null
}

function updateThemeColorMeta() {
  if (typeof document === 'undefined') return
  const meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) return
  const color = getComputedStyle(document.body)
    .getPropertyValue('--banco-primary')
    .trim()
  if (color) meta.setAttribute('content', color)
}

export const useThemeStore = defineStore('theme', {
  state: () => ({
    mode: readThemeMode(),
    systemDark: false
  }),
  getters: {
    resolvedTheme: (state) => resolveTheme(state.mode, state.systemDark),
    isDark() {
      return this.resolvedTheme === 'dark'
    }
  },
  actions: {
    init() {
      detachSystemListener()
      this.mode = readThemeMode()
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        mediaQuery = window.matchMedia(THEME_SYSTEM_QUERY)
        this.systemDark = mediaQuery.matches
        mediaListener = (event) => {
          this.systemDark = event.matches
          if (this.mode === 'system') this.apply()
        }
        if (typeof mediaQuery.addEventListener === 'function') {
          mediaQuery.addEventListener('change', mediaListener)
        } else if (typeof mediaQuery.addListener === 'function') {
          mediaQuery.addListener(mediaListener)
        }
      } else {
        this.systemDark = false
      }
      this.apply()
    },

    setMode(mode) {
      this.mode = writeThemeMode(mode)
      this.apply()
    },

    apply() {
      Dark.set(this.isDark)
      updateThemeColorMeta()
    },

    dispose() {
      detachSystemListener()
    }
  }
})
