import { defineStore } from 'pinia'
import { getPublicInfo } from 'src/services/public.service'

export const DEFAULT_BANK_NAME = 'Banco di Solidarietà'
export const DEFAULT_PICKUP_LOCATION = ''

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function normalizeBankInfo(data) {
  const payload = data && typeof data === 'object' ? data : {}
  return {
    bankName: cleanText(payload.bankName) || DEFAULT_BANK_NAME,
    pickupLocation: cleanText(payload.pickupLocation) || DEFAULT_PICKUP_LOCATION
  }
}

export const useBankInfoStore = defineStore('bankInfo', {
  state: () => ({
    bankName: DEFAULT_BANK_NAME,
    pickupLocation: DEFAULT_PICKUP_LOCATION,
    loading: false,
    loaded: false
  }),

  actions: {
    /**
     * Carica nome banco e luogo di ritiro. In caso di errore mantiene i
     * fallback e non blocca il flusso della pagina pubblica.
     */
    async load({ force = false } = {}) {
      if ((this.loaded && !force) || this.loading) {
        return { bankName: this.bankName, pickupLocation: this.pickupLocation }
      }

      this.loading = true
      try {
        const { data } = await getPublicInfo()
        const info = normalizeBankInfo(data)
        this.bankName = info.bankName
        this.pickupLocation = info.pickupLocation
        this.loaded = true
        return info
      } catch (error) {
        console.warn(
          '[bankInfo] informazioni pubbliche non disponibili, uso i valori predefiniti.',
          error
        )
        this.bankName = DEFAULT_BANK_NAME
        this.pickupLocation = DEFAULT_PICKUP_LOCATION
        return { bankName: this.bankName, pickupLocation: this.pickupLocation }
      } finally {
        this.loading = false
      }
    }
  }
})
