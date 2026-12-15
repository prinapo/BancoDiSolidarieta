import { defineStore } from 'pinia'
import {
  loadSettings as loadSettingsUseCase,
  saveSettings as saveSettingsUseCase,
  sendTestEmail as sendTestEmailUseCase
} from 'src/usecases/settings'
import { runLoad } from 'src/utils/asyncStore'
import { apiErrorMessage } from 'src/utils/staff'

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    settings: {},
    templates: {},
    schema: { fields: [], templates: [] },
    loading: false,
    error: null,
    loaded: false,
    saving: false,
    saveError: null,
    savedMessage: '',
    testSending: false,
    testError: null,
    testResult: null
  }),

  actions: {
    async load() {
      const data = await runLoad(
        this,
        'loading',
        'error',
        'Impossibile caricare le impostazioni.',
        () => loadSettingsUseCase()
      )
      if (data) {
        this.settings = data.settings || {}
        this.templates = data.templates || {}
        this.schema = data.schema || { fields: [], templates: [] }
        this.loaded = true
      }
      return data
    },

    async save(payload) {
      this.saving = true
      this.saveError = null
      this.savedMessage = ''
      try {
        const data = await saveSettingsUseCase(payload)
        this.settings = data.settings || this.settings
        this.templates = data.templates || this.templates
        if (data.schema) this.schema = data.schema
        this.savedMessage = data.message || 'Impostazioni salvate.'
        return true
      } catch (error) {
        this.saveError = apiErrorMessage(error, 'Impossibile salvare le impostazioni.')
        return false
      } finally {
        this.saving = false
      }
    },

    async sendTestEmail({ to, includeIcal }) {
      this.testSending = true
      this.testError = null
      this.testResult = null
      try {
        this.testResult = await sendTestEmailUseCase({ to, includeIcal })
        return true
      } catch (error) {
        this.testError = apiErrorMessage(error, 'Invio email di prova non riuscito.')
        return false
      } finally {
        this.testSending = false
      }
    },

    clearMessages() {
      this.error = null
      this.saveError = null
      this.savedMessage = ''
      this.testError = null
      this.testResult = null
    }
  }
})
