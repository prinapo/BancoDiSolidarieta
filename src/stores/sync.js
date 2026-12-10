import { defineStore } from 'pinia'
import { apiErrorMessage } from 'src/utils/staff'
import {
  downloadProductionSnapshot,
  importProductionSnapshot,
  loadSyncStatus
} from 'src/usecases/sync'

export const useSyncStore = defineStore('sync', {
  state: () => ({
    enabled: false,
    configured: false,
    statusLoading: false,
    downloading: false,
    importing: false,
    snapshot: null,
    result: null,
    error: null
  }),
  actions: {
    async loadStatus() {
      this.statusLoading = true
      this.error = null
      try {
        const status = await loadSyncStatus()
        this.enabled = Boolean(status?.enabled)
        this.configured = Boolean(status?.configured)
      } catch (error) {
        this.error = apiErrorMessage(error, 'Stato sync non disponibile.')
      } finally {
        this.statusLoading = false
      }
    },

    async download() {
      this.downloading = true
      this.error = null
      this.snapshot = null
      this.result = null
      try {
        this.snapshot = await downloadProductionSnapshot()
        return true
      } catch (error) {
        this.error = apiErrorMessage(error, 'Download da produzione fallito.')
        return false
      } finally {
        this.downloading = false
      }
    },

    async importSnapshot() {
      if (!this.snapshot?.dir) return false
      this.importing = true
      this.error = null
      try {
        this.result = await importProductionSnapshot(this.snapshot.dir)
        return true
      } catch (error) {
        this.error = apiErrorMessage(error, 'Import in development fallito.')
        return false
      } finally {
        this.importing = false
      }
    },

    reset() {
      this.snapshot = null
      this.result = null
      this.error = null
    }
  }
})
