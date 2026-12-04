import { defineStore } from 'pinia'
import {
  cancelPublicBooking,
  createPublicBooking,
  getPublicSlots
} from 'src/services/public.service'

const PUBLIC_EMAIL_KEY = 'banco_public_email'

const REPLACEMENT_MESSAGE =
  'La prenotazione precedente è stata cancellata e la nuova è attiva.'

let slotsRequestSeq = 0
let foregroundSlotLoads = 0

function readStoredEmail() {
  try {
    return localStorage.getItem(PUBLIC_EMAIL_KEY) || ''
  } catch {
    return ''
  }
}

function storeEmail(email) {
  try {
    if (email) localStorage.setItem(PUBLIC_EMAIL_KEY, email)
    else localStorage.removeItem(PUBLIC_EMAIL_KEY)
  } catch {
    // Storage non disponibile (es. navigazione privata): la pagina funziona lo stesso.
  }
}

function backendMessage(error) {
  const data = error?.response?.data
  if (!data) return ''
  if (typeof data === 'string') return data.trim()
  if (typeof data.message === 'string') return data.message.trim()
  if (typeof data.error === 'string') return data.error.trim()
  const directus = data.errors?.[0]?.message
  return typeof directus === 'string' ? directus.trim() : ''
}

function apiErrorMessage(error, fallback) {
  if (!error?.response) {
    if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
      return 'Il server sta impiegando troppo tempo a rispondere. Riprova tra poco.'
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return 'Sei offline. Controlla la connessione e riprova.'
    }
    return 'Impossibile contattare il server. Controlla la connessione e riprova.'
  }

  const message = backendMessage(error)
  if (message) return message

  const status = error.response.status
  if (status === 400) {
    return 'I dati inseriti non sono validi. Controlla email e dati della prenotazione.'
  }
  if (status === 404) {
    return 'Prenotazione non trovata. Aggiorna la pagina e riprova.'
  }
  if (status === 409) {
    return 'Questo orario non è più disponibile. Aggiorna gli slot e scegline un altro.'
  }
  if (status === 429) {
    return 'Troppe richieste in poco tempo. Attendi qualche istante e riprova.'
  }
  if (status >= 500) {
    return 'Il servizio di prenotazione non è disponibile. Riprova tra poco.'
  }
  return fallback
}

function normalizeDays(value) {
  return Array.isArray(value) ? value.filter((day) => day && day.date) : []
}

export const usePublicBookingStore = defineStore('publicBooking', {
  state: () => ({
    email: readStoredEmail(),
    days: [],
    volunteer: null,
    existingBooking: null,
    loadingSlots: false,
    error: null,
    actionError: null,
    actionStatus: null,
    submitting: false,
    cancelling: false,
    successMessage: null,
    loadedOnce: false
  }),

  getters: {
    hasEmail: (state) => Boolean(state.email),
    assignedAssistiti: (state) => state.volunteer?.assistiti || [],
    knowsVolunteer: (state) => Boolean(state.volunteer),
    hasExistingBooking: (state) => Boolean(state.existingBooking?.id)
  },

  actions: {
    setEmail(email) {
      const cleanEmail = String(email || '').trim()
      this.email = cleanEmail
      storeEmail(cleanEmail)
    },

    forgetEmail() {
      this.setEmail('')
      this.volunteer = null
      this.existingBooking = null
      this.clearActionError()
    },

    clearSuccess() {
      this.successMessage = null
    },

    clearActionError() {
      this.actionError = null
      this.actionStatus = null
    },

    async loadSlots({ silent = false } = {}) {
      const requestId = ++slotsRequestSeq
      if (!silent) {
        foregroundSlotLoads += 1
        this.loadingSlots = true
      }
      this.error = null

      try {
        const { data } = await getPublicSlots(this.email)
        if (requestId !== slotsRequestSeq) return { ok: true, stale: true }

        const payload = data && typeof data === 'object' ? data : {}

        this.days = normalizeDays(payload.days)
        this.volunteer = payload.volunteer || null
        this.existingBooking = payload.existing_booking || null
        this.loadedOnce = true

        return { ok: true }
      } catch (error) {
        if (requestId !== slotsRequestSeq) return { ok: false, stale: true }

        const message = apiErrorMessage(
          error,
          'Non riusciamo a caricare gli appuntamenti.'
        )
        this.error = message
        return {
          ok: false,
          message,
          status: error?.response?.status || null
        }
      } finally {
        if (!silent) {
          foregroundSlotLoads = Math.max(0, foregroundSlotLoads - 1)
          this.loadingSlots = foregroundSlotLoads > 0
        }
      }
    },

    async book({ codiceAssistito, date, time }) {
      this.submitting = true
      this.clearActionError()

      const wasReplacing = Boolean(this.existingBooking)

      try {
        const { data, status } = await createPublicBooking({
          email: this.email,
          codice_assistito: codiceAssistito,
          date,
          time
        })
        const payload = data && typeof data === 'object' ? data : {}
        const replaced = status === 200 || wasReplacing
        const booking = payload.booking || null

        if (replaced) {
          this.successMessage = REPLACEMENT_MESSAGE
        } else {
          this.successMessage =
            typeof payload.message === 'string' && payload.message.trim()
              ? payload.message.trim()
              : 'Prenotazione confermata.'
        }

        if (booking) this.existingBooking = booking

        // Aggiorna capienze e prenotazione attiva senza nascondere il risultato.
        await this.loadSlots({ silent: true })

        // Se il GET è momentaneamente in ritardo, manteniamo la conferma appena ricevuta.
        if (booking) this.existingBooking = booking

        return {
          ok: true,
          message: this.successMessage,
          replaced,
          booking
        }
      } catch (error) {
        const message = apiErrorMessage(
          error,
          'Non è stato possibile completare la prenotazione.'
        )
        this.actionError = message
        this.actionStatus = error?.response?.status || null

        if (error?.response?.status === 409) {
          await this.loadSlots({ silent: true })
        }

        return {
          ok: false,
          message,
          status: error?.response?.status || null
        }
      } finally {
        this.submitting = false
      }
    },

    async cancel() {
      const booking = this.existingBooking
      if (!booking?.id) {
        return {
          ok: false,
          message: 'Non c’è nessuna prenotazione attiva da annullare.'
        }
      }

      this.cancelling = true
      this.clearActionError()

      try {
        const { data } = await cancelPublicBooking({
          email: this.email,
          booking_id: booking.id
        })
        const payload = data && typeof data === 'object' ? data : {}

        this.existingBooking = null
        this.successMessage =
          typeof payload.message === 'string' && payload.message.trim()
            ? payload.message.trim()
            : 'Prenotazione annullata.'

        await this.loadSlots({ silent: true })
        // Il GET può arrivare leggermente in ritardo dopo l'annullamento.
        this.existingBooking = null

        return { ok: true, message: this.successMessage }
      } catch (error) {
        const message = apiErrorMessage(
          error,
          'Non è stato possibile annullare la prenotazione.'
        )
        this.actionError = message
        this.actionStatus = error?.response?.status || null
        return {
          ok: false,
          message,
          status: error?.response?.status || null
        }
      } finally {
        this.cancelling = false
      }
    }
  }
})
