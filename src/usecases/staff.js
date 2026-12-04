import * as staffService from 'src/services/staff.service'
import { todayISO } from 'src/utils/format'
import {
  buildAperturaPayload,
  buildEccezionePayload,
  normalizeAssistiti,
  normalizeCalendar,
  normalizeConsegneStorico,
  normalizeDistribution,
  normalizeOverview,
  normalizePrenotazioniStorico,
  normalizeStats
} from 'src/utils/staff'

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

export async function loadAssistiti() {
  return normalizeAssistiti(await staffService.getAssistiti())
}

export async function loadAssistitoHistory(assistitoId) {
  if (!assistitoId) throw new Error('Assistito non valido.')
  const [prenotazioni, consegne] = await Promise.all([
    staffService.getPrenotazioniAssistito(assistitoId),
    staffService.getConsegneAssistito(assistitoId)
  ])
  return {
    prenotazioni: normalizePrenotazioniStorico(prenotazioni),
    consegne: normalizeConsegneStorico(consegne)
  }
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
