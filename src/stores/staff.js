import { defineStore } from 'pinia'
import { todayISO } from 'src/utils/format'
import { runLoad, runMutation } from 'src/utils/asyncStore'
import { apiErrorMessage } from 'src/utils/staff'
import {
  closeApertura as closeAperturaUseCase,
  createApertura as createAperturaUseCase,
  createEccezione as createEccezioneUseCase,
  loadAssistitoHistory as loadAssistitoHistoryUseCase,
  loadAssistiti as loadAssistitiUseCase,
  saveAssistito as saveAssistitoUseCase,
  createAssistito as createAssistitoUseCase,
  deleteAssistito as deleteAssistitoUseCase,
  loadCalendar as loadCalendarUseCase,
  loadEvents as loadEventsUseCase,
  loadDistribution as loadDistributionUseCase,
  loadOverview as loadOverviewUseCase,
  loadStats as loadStatsUseCase,
  associateBookingFamily as associateBookingFamilyUseCase,
  registerCheckin,
  registerWalkin,
  undoCheckin as undoCheckinUseCase,
  createEvent as createEventUseCase,
  updateEvent as updateEventUseCase,
  deleteEvent as deleteEventUseCase,
  updateEccezione as updateEccezioneUseCase,
  deleteEccezione as deleteEccezioneUseCase,
  cancelBooking as cancelBookingUseCase,
  sendBookingMessage as sendBookingMessageUseCase,
  removeEventSignup as removeEventSignupUseCase,
  sendEventMessage as sendEventMessageUseCase
} from 'src/usecases/staff'

const emptyDetail = () => ({
  assistito: null,
  prenotazioni: [],
  consegne: [],
  loading: false,
  error: null
})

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
    savingAssistito: false,
    assistitoError: null,

    detail: emptyDetail(),

    calendar: { aperture: [], eccezioni: [], bookingsByDate: {}, whatsapp: '' },
    calendarLoading: false,
    calendarError: null,
    savingApertura: false,
    aperturaError: null,
    savingEccezione: false,
    eccezioneError: null,

    events: [],
    eventsLoading: false,
    eventsError: null,
    savingEvent: false,
    eventError: null,

    stats: null,
    statsLoading: false,
    statsError: null,

    checkinLoadingId: null,
    checkinError: null,

    associatingBooking: false,
    associationError: null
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

    async walkin(form) {
      this.checkinLoadingId = 'walkin'
      this.checkinError = null
      try {
        await registerWalkin(form)
        await this.loadDistribution(this.distributionDate)
        return true
      } catch (error) {
        this.checkinError = apiErrorMessage(error, 'Impossibile registrare la consegna.')
        return false
      } finally {
        this.checkinLoadingId = null
      }
    },

    async undoCheckin(bookingId, assistitoId = null) {
      this.checkinLoadingId = bookingId
      this.checkinError = null
      try {
        await undoCheckinUseCase(bookingId, assistitoId)
        await this.loadDistribution(this.distributionDate)
        return true
      } catch (error) {
        this.checkinError = apiErrorMessage(error, 'Impossibile annullare il check-in.')
        return false
      } finally {
        this.checkinLoadingId = null
      }
    },

    clearCheckinError() {
      this.checkinError = null
    },

    async associateBookingFamily({ bookingId, assistitoIds }) {
      this.associatingBooking = true
      this.associationError = null
      try {
        await associateBookingFamilyUseCase({ bookingId, assistitoIds })
        await Promise.all([
          this.loadDistribution(this.distributionDate),
          this.loadAssistiti()
        ])
        return true
      } catch (error) {
        this.associationError = apiErrorMessage(
          error,
          'Impossibile associare la famiglia alla prenotazione.'
        )
        return false
      } finally {
        this.associatingBooking = false
      }
    },

    clearAssociationError() {
      this.associationError = null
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
      this.assistitoError = null
      this.detail = {
        ...emptyDetail(),
        assistito,
        loading: true
      }
      await this.loadAssistitoHistory()
    },

    async saveAssistito(id, form) {
      this.savingAssistito = true
      this.assistitoError = null
      try {
        const updated = await saveAssistitoUseCase(id, form)
        const patch = {
          referente: updated.referente,
          tipo: updated.tipo,
          stato: updated.stato,
          indirizzo: updated.indirizzo,
          telefono: updated.telefono,
          note: updated.note,
          codiceFiscale: updated.codiceFiscale,
          codiceFascicolo: updated.codiceFascicolo,
          dataNascita: updated.dataNascita,
          luogoNascita: updated.luogoNascita,
          sesso: updated.sesso,
          ufficiale: updated.ufficiale
        }
        const index = this.assistiti.findIndex((item) => item.id === id)
        if (index >= 0) this.assistiti[index] = { ...this.assistiti[index], ...patch }
        if (this.detail.assistito?.id === id) {
          this.detail.assistito = { ...this.detail.assistito, ...patch }
        }
        return true
      } catch (error) {
        this.assistitoError = apiErrorMessage(error, 'Impossibile salvare l’assistito.')
        return false
      } finally {
        this.savingAssistito = false
      }
    },

    async createAssistito(form) {
      this.savingAssistito = true
      this.assistitoError = null
      try {
        const created = await createAssistitoUseCase(form)
        await this.loadAssistiti()
        return created
      } catch (error) {
        this.assistitoError = apiErrorMessage(error, 'Impossibile creare l’assistito.')
        return null
      } finally {
        this.savingAssistito = false
      }
    },

    async deleteAssistito(id) {
      this.savingAssistito = true
      this.assistitoError = null
      try {
        await deleteAssistitoUseCase(id)
        if (this.detail.assistito?.id === id) {
          this.detail = emptyDetail()
        }
        await this.loadAssistiti()
        return true
      } catch (error) {
        this.assistitoError = apiErrorMessage(error, 'Impossibile eliminare l’assistito.')
        return false
      } finally {
        this.savingAssistito = false
      }
    },

    clearAssistitoError() {
      this.assistitoError = null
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

    async loadEvents() {
      const data = await runLoad(
        this,
        'eventsLoading',
        'eventsError',
        'Impossibile caricare gli eventi.',
        loadEventsUseCase
      )
      if (data) this.events = Array.isArray(data.events) ? data.events : []
    },

    async createEvent(form) {
      return runMutation(this, {
        savingKey: 'savingEvent',
        errorKey: 'eventError',
        fallback: 'Impossibile creare l’evento.',
        task: () => createEventUseCase(form),
        reload: () => this.loadEvents()
      })
    },

    async updateEvent(id, form) {
      return runMutation(this, {
        savingKey: 'savingEvent',
        errorKey: 'eventError',
        fallback: 'Impossibile aggiornare l’evento.',
        task: () => updateEventUseCase(id, form),
        reload: () => this.loadEvents()
      })
    },

    async deleteEvent(id) {
      return runMutation(this, {
        savingKey: 'savingEvent',
        errorKey: 'eventError',
        fallback: 'Impossibile eliminare l’evento.',
        task: () => deleteEventUseCase(id),
        reload: () => this.loadEvents()
      })
    },

    clearEventError() {
      this.eventError = null
    },

    async createApertura(form) {
      return runMutation(this, {
        savingKey: 'savingApertura',
        errorKey: 'aperturaError',
        fallback: 'Impossibile creare la regola di apertura.',
        task: () => createAperturaUseCase(form),
        reload: () => this.loadCalendar()
      })
    },

    clearAperturaError() {
      this.aperturaError = null
    },

    async closeApertura(id, date) {
      return runMutation(this, {
        savingKey: 'savingApertura',
        errorKey: 'aperturaError',
        fallback: 'Impossibile interrompere la regola.',
        task: () => closeAperturaUseCase(id, date),
        reload: () => this.loadCalendar()
      })
    },

    async createEccezione(form) {
      return runMutation(this, {
        savingKey: 'savingEccezione',
        errorKey: 'eccezioneError',
        fallback: 'Impossibile salvare l’eccezione.',
        task: () => createEccezioneUseCase(form),
        reload: () => this.loadCalendar()
      })
    },

    async updateEccezione(id, form) {
      return runMutation(this, {
        savingKey: 'savingEccezione',
        errorKey: 'eccezioneError',
        fallback: 'Impossibile aggiornare l’eccezione.',
        task: () => updateEccezioneUseCase(id, form),
        reload: () => this.loadCalendar()
      })
    },

    async deleteEccezione(id) {
      return runMutation(this, {
        savingKey: 'savingEccezione',
        errorKey: 'eccezioneError',
        fallback: 'Impossibile eliminare l’eccezione.',
        task: () => deleteEccezioneUseCase(id),
        reload: () => this.loadCalendar()
      })
    },

    clearEccezioneError() {
      this.eccezioneError = null
    },

    async cancelBooking(id, message = '') {
      this.checkinLoadingId = id
      this.checkinError = null
      try {
        await cancelBookingUseCase(id, message)
        await this.loadDistribution(this.distributionDate)
        return true
      } catch (error) {
        this.checkinError = apiErrorMessage(error, 'Impossibile annullare la prenotazione.')
        return false
      } finally {
        this.checkinLoadingId = null
      }
    },

    async sendBookingMessage(id, message) {
      this.checkinError = null
      try {
        await sendBookingMessageUseCase(id, message)
        return true
      } catch (error) {
        this.checkinError = apiErrorMessage(error, 'Impossibile registrare il messaggio.')
        return false
      }
    },

    async removeEventSignup(eventId, signupId) {
      try {
        await removeEventSignupUseCase(eventId, signupId)
        await this.loadEvents()
        return true
      } catch (error) {
        this.eventError = apiErrorMessage(error, 'Impossibile rimuovere l’iscrizione.')
        return false
      }
    },

    async sendEventMessage(eventId, message) {
      try {
        await sendEventMessageUseCase(eventId, message)
        return true
      } catch (error) {
        this.eventError = apiErrorMessage(error, 'Impossibile registrare il messaggio.')
        return false
      }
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
