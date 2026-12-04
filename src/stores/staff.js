import { defineStore } from 'pinia'
import { todayISO } from 'src/utils/format'
import { apiErrorMessage } from 'src/utils/staff'
import {
  createApertura as createAperturaUseCase,
  createEccezione as createEccezioneUseCase,
  loadAssistitoHistory as loadAssistitoHistoryUseCase,
  loadAssistiti as loadAssistitiUseCase,
  loadCalendar as loadCalendarUseCase,
  loadDistribution as loadDistributionUseCase,
  loadOverview as loadOverviewUseCase,
  loadStats as loadStatsUseCase,
  registerCheckin
} from 'src/usecases/staff'

const emptyDetail = () => ({
  assistito: null,
  prenotazioni: [],
  consegne: [],
  loading: false,
  error: null
})

async function runLoad(store, loadingKey, errorKey, fallback, task) {
  store[loadingKey] = true
  store[errorKey] = null
  try {
    return await task()
  } catch (error) {
    store[errorKey] = apiErrorMessage(error, fallback)
    return null
  } finally {
    store[loadingKey] = false
  }
}

export const useStaffStore = defineStore('staff', {
  state: () => ({
    overview: null,
    overviewLoading: false,
    overviewError: null,

    distributionDate: todayISO(),
    distribution: { date: null, bookings: [] },
    distributionLoading: false,
    distributionError: null,

    assistiti: [],
    assistitiLoading: false,
    assistitiError: null,

    detail: emptyDetail(),

    calendar: { aperture: [], eccezioni: [], whatsapp: '' },
    calendarLoading: false,
    calendarError: null,
    savingApertura: false,
    aperturaError: null,
    savingEccezione: false,
    eccezioneError: null,

    stats: null,
    statsLoading: false,
    statsError: null,

    checkinLoadingId: null,
    checkinError: null
  }),
  getters: {
    distributionCounts: (state) => {
      const bookings = state.distribution.bookings || []
      return {
        total: bookings.length,
        consegnati: bookings.filter((booking) => booking.outcome === 'consegnato').length,
        nonVenuti: bookings.filter((booking) => booking.outcome === 'non_venuto').length
      }
    }
  },
  actions: {
    async loadOverview() {
      const data = await runLoad(
        this,
        'overviewLoading',
        'overviewError',
        'Impossibile caricare la panoramica.',
        loadOverviewUseCase
      )
      if (data) this.overview = data
    },

    async loadDistribution(date = this.distributionDate) {
      this.distributionDate = date || todayISO()
      const data = await runLoad(
        this,
        'distributionLoading',
        'distributionError',
        'Impossibile caricare le prenotazioni del giorno.',
        () => loadDistributionUseCase(this.distributionDate)
      )
      if (data) this.distribution = data
    },

    async checkin({ bookingId, esito, motivo, assistitoId, ritiratoDa, delegato }) {
      this.checkinLoadingId = bookingId
      this.checkinError = null
      try {
        await registerCheckin({ bookingId, esito, motivo, assistitoId, ritiratoDa, delegato })
        await this.loadDistribution(this.distributionDate)
        return true
      } catch (error) {
        this.checkinError = apiErrorMessage(error, 'Impossibile registrare il check-in.')
        return false
      } finally {
        this.checkinLoadingId = null
      }
    },

    clearCheckinError() {
      this.checkinError = null
    },

    async loadAssistiti() {
      const data = await runLoad(
        this,
        'assistitiLoading',
        'assistitiError',
        'Impossibile caricare gli assistiti.',
        loadAssistitiUseCase
      )
      if (data) this.assistiti = data
    },

    async openAssistito(assistito) {
      this.detail = {
        ...emptyDetail(),
        assistito,
        loading: true
      }
      await this.loadAssistitoHistory()
    },

    async loadAssistitoHistory() {
      if (!this.detail.assistito?.id) return
      this.detail.loading = true
      this.detail.error = null
      try {
        const data = await loadAssistitoHistoryUseCase(this.detail.assistito.id)
        this.detail.prenotazioni = data.prenotazioni
        this.detail.consegne = data.consegne
      } catch (error) {
        this.detail.error = apiErrorMessage(
          error,
          'Storico dell’assistito non disponibile.'
        )
      } finally {
        this.detail.loading = false
      }
    },

    clearAssistito() {
      this.detail = emptyDetail()
    },

    async loadCalendar() {
      const data = await runLoad(
        this,
        'calendarLoading',
        'calendarError',
        'Impossibile caricare il calendario.',
        loadCalendarUseCase
      )
      if (data) this.calendar = data
    },

    async createApertura(form) {
      this.savingApertura = true
      this.aperturaError = null
      try {
        await createAperturaUseCase(form)
        await this.loadCalendar()
        return true
      } catch (error) {
        this.aperturaError = apiErrorMessage(error, 'Impossibile creare la regola di apertura.')
        return false
      } finally {
        this.savingApertura = false
      }
    },

    clearAperturaError() {
      this.aperturaError = null
    },

    async createEccezione(form) {
      this.savingEccezione = true
      this.eccezioneError = null
      try {
        await createEccezioneUseCase(form)
        await this.loadCalendar()
        return true
      } catch (error) {
        this.eccezioneError = apiErrorMessage(error, 'Impossibile salvare l’eccezione.')
        return false
      } finally {
        this.savingEccezione = false
      }
    },

    clearEccezioneError() {
      this.eccezioneError = null
    },

    async loadStats() {
      const data = await runLoad(
        this,
        'statsLoading',
        'statsError',
        'Impossibile caricare le statistiche.',
        loadStatsUseCase
      )
      if (data) this.stats = data
    }
  }
})
