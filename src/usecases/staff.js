import * as staffService from 'src/services/staff.service'
import { addDaysISO, todayISO } from 'src/utils/format'
import { normalizeLevel } from 'src/utils/roles'
import {
  buildAperturaPayload,
  buildEccezionePayload,
  normalizeAssistiti,
  normalizeAssistito,
  normalizeAssistitoHistory,
  normalizeCalendar,
  normalizeDistribution,
  normalizeOverview,
  normalizeStats
} from 'src/utils/staff'
import { buildAssistitoPayload, validateAssistitoPayload } from 'src/utils/assistiti'
import { validatePassword } from 'src/utils/password'

export async function loadStaffProfile() {
  const payload = await staffService.getMe()
  return {
    level: normalizeLevel(payload?.level),
    mustChangePassword: Boolean(
      payload?.user?.must_change_password ?? payload?.must_change_password
    )
  }
}

export async function loadStaffLevel() {
  return (await loadStaffProfile()).level
}

export async function changePassword(currentPassword, newPassword) {
  if (!currentPassword) throw new Error('Inserisci la password attuale.')
  const error = validatePassword(newPassword)
  if (error) throw new Error(error)
  if (currentPassword === newPassword) {
    throw new Error('La nuova password deve essere diversa da quella attuale.')
  }
  await staffService.changePassword(currentPassword, newPassword)
}

export async function loadOverview() {
  return normalizeOverview(await staffService.getOverview())
}

export async function loadDistribution(date = todayISO()) {
  return normalizeDistribution(await staffService.getDistribution(date))
}

export async function registerCheckin({ bookingId, esito, motivo, assistitoId, ritiratoDa, delegato }) {
  if (!bookingId || !['consegnato', 'non_venuto'].includes(esito)) {
    throw new Error('Dati del check-in non validi.')
  }
  await staffService.sendCheckin({ bookingId, esito, motivo, assistitoId, ritiratoDa, delegato })
}

export async function associateBookingFamily({ bookingId, assistitoIds }) {
  if (!bookingId) throw new Error('Prenotazione non valida.')
  const ids = Array.isArray(assistitoIds) ? assistitoIds.filter(Boolean) : []
  if (!ids.length) throw new Error('Seleziona almeno una famiglia.')
  await staffService.associateBookingFamily(bookingId, ids)
}

export async function registerWalkin({ assistitoId, date, ritiratoDa, delegato, note }) {
  if (!assistitoId) throw new Error('Seleziona la famiglia.')
  if (!date) throw new Error('Data non valida.')
  await staffService.createWalkin({
    assistito_id: assistitoId,
    data: date,
    ritirato_da: ritiratoDa || null,
    delegato: Boolean(delegato),
    note: note || null
  })
}

export async function undoCheckin(bookingId, assistitoId = null) {
  if (!bookingId) throw new Error('Prenotazione non valida.')
  await staffService.sendCheckinUndo({ bookingId, assistitoId })
}

export async function loadAssistiti() {
  return normalizeAssistiti(await staffService.getAssistiti())
}

export async function saveAssistito(id, form) {
  if (!id) throw new Error('Assistito non valido.')
  const payload = buildAssistitoPayload(form)
  const error = validateAssistitoPayload(payload)
  if (error) throw new Error(error)
  const response = await staffService.updateAssistito(id, payload)
  return normalizeAssistito(response.assistito || response)
}

export async function createAssistito(form) {
  const payload = buildAssistitoPayload(form)
  const error = validateAssistitoPayload(payload, { requireCode: true })
  if (error) throw new Error(error)
  const response = await staffService.createAssistito(payload)
  return normalizeAssistito(response.assistito || response)
}

export async function deleteAssistito(id) {
  if (!id) throw new Error('Assistito non valido.')
  await staffService.deleteAssistito(id)
}

export async function loadAssistitoHistory(assistitoId) {
  if (!assistitoId) throw new Error('Assistito non valido.')
  return normalizeAssistitoHistory(await staffService.getAssistitoHistory(assistitoId))
}

export async function loadCalendar() {
  return normalizeCalendar(await staffService.getCalendar())
}

export async function createApertura(form) {
  if (!Array.isArray(form?.days) || !form.days.length) {
    throw new Error('Seleziona almeno un giorno della settimana.')
  }
  if (!form.oraInizio || !form.oraFine) {
    throw new Error('Indica l’orario di inizio e di fine.')
  }
  if (form.oraFine <= form.oraInizio) {
    throw new Error('L’orario di fine deve essere successivo all’inizio.')
  }
  if (form.validTo && form.validFrom && form.validTo < form.validFrom) {
    throw new Error('La data di fine non può precedere la data di inizio.')
  }
  if (Number(form.slot) <= 0 || Number(form.maxPerSlot) <= 0) {
    throw new Error('Durata slot e massimo per slot devono essere maggiori di zero.')
  }
  await staffService.createApertura(buildAperturaPayload(form))
}

export async function closeApertura(id, date) {
  if (!id) throw new Error('Regola di apertura non valida.')
  if (!date) throw new Error('Indica da quando interrompere la regola.')
  const endDate = addDaysISO(date, -1)
  await staffService.updateApertura(id, { data_fine: endDate })
  return endDate
}

export async function createEccezione(form) {
  if (!form?.aperturaId) throw new Error('Seleziona la regola di apertura.')
  if (!form.date) throw new Error('Indica la data dell’eccezione.')
  if (!['cancellata', 'spostata', 'straordinaria'].includes(form.tipo)) {
    throw new Error('Seleziona il tipo di eccezione.')
  }
  await staffService.createEccezione(buildEccezionePayload(form))
}

export async function loadStats() {
  return normalizeStats(await staffService.getStats())
}


export async function loadEvents() {
  return staffService.getEvents()
}

function buildEventPayload(form = {}) {
  const payload = {
    titolo: form.titolo,
    tipo: form.tipo || 'altro',
    data: form.data,
    ora_inizio: form.ora_inizio || form.oraInizio,
    ora_fine: form.ora_fine || form.oraFine || null,
    colore: form.colore || '',
    luogo: form.luogo || null,
    descrizione: form.descrizione || null
  }
  if (!payload.titolo || !payload.data || !payload.ora_inizio) {
    throw new Error('Titolo, data e ora di inizio sono obbligatori.')
  }
  return payload
}

export async function createEvent(form) {
  return staffService.createEvent(buildEventPayload(form))
}

export async function updateEvent(id, form) {
  if (!id) throw new Error('Evento non valido.')
  return staffService.updateEvent(id, buildEventPayload(form))
}

export async function deleteEvent(id) {
  if (!id) throw new Error('Evento non valido.')
  await staffService.deleteEvent(id)
}

export async function updateEccezione(id, form) {
  if (!id) throw new Error('Eccezione non valida.')
  if (!form?.aperturaId) throw new Error('Seleziona la regola di apertura.')
  if (!form.date) throw new Error('Indica la data dell’eccezione.')
  if (!['cancellata', 'spostata', 'straordinaria'].includes(form.tipo)) {
    throw new Error('Seleziona il tipo di eccezione.')
  }
  await staffService.updateEccezione(id, buildEccezionePayload(form))
}

export async function deleteEccezione(id) {
  if (!id) throw new Error('Eccezione non valida.')
  await staffService.deleteEccezione(id)
}

export async function cancelBooking(id, message = '') {
  if (!id) throw new Error('Prenotazione non valida.')
  await staffService.cancelBooking(id, message)
}

export async function sendBookingMessage(id, message) {
  if (!id) throw new Error('Prenotazione non valida.')
  if (!message?.trim()) throw new Error('Scrivi il messaggio.')
  await staffService.sendBookingMessage(id, message.trim())
}

export async function removeEventSignup(eventId, signupId) {
  if (!eventId || !signupId) throw new Error('Iscrizione non valida.')
  await staffService.removeEventSignup(eventId, signupId)
}

export async function sendEventMessage(eventId, message) {
  if (!eventId) throw new Error('Evento non valido.')
  if (!message?.trim()) throw new Error('Scrivi il messaggio.')
  await staffService.sendEventMessage(eventId, message.trim())
}
