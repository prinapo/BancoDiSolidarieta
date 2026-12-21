import { capitalize, formatTime, humanizeKey, todayISO, weekdayCodes } from 'src/utils/format'
import { normalizeLevel } from 'src/utils/roles'

const DAY_CODES = weekdayCodes()
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const VOLUNTEER_STATES = Object.freeze(['attivo', 'da_verificare', 'sospeso'])

const ITALIAN_DAYS = {
  lunedi: 'MO',
  lunedì: 'MO',
  martedi: 'TU',
  martedì: 'TU',
  mercoledi: 'WE',
  mercoledì: 'WE',
  giovedi: 'TH',
  giovedì: 'TH',
  venerdi: 'FR',
  venerdì: 'FR',
  sabato: 'SA',
  domenica: 'SU'
}

export function unwrap(payload) {
  if (payload == null) return payload
  if (Array.isArray(payload)) return payload
  if (typeof payload === 'object' && payload.data !== undefined) return unwrap(payload.data)
  return payload
}

export function collectionFrom(raw, keys = []) {
  if (Array.isArray(raw)) return raw
  if (!raw || typeof raw !== 'object') return []
  for (const key of keys) {
    if (Array.isArray(raw[key])) return raw[key]
  }
  return []
}

export function toNumber(...values) {
  for (const value of values) {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean') continue
    const number = Number(value)
    if (Number.isFinite(number)) return number
  }
  return null
}

function text(...values) {
  for (const value of values) {
    if (value === null || value === undefined) continue
    const result = String(value).trim()
    if (result) return result
  }
  return ''
}

function flattenNumbers(value, prefix = '', target = {}) {
  if (value === null || value === undefined) return target
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (prefix) target[prefix] = value
    return target
  }
  if (Array.isArray(value) || typeof value !== 'object') return target
  for (const [key, child] of Object.entries(value)) {
    flattenNumbers(child, prefix ? `${prefix}.${key}` : key, target)
  }
  return target
}

function dayCode(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') {
    if (value === 0) return 'SU'
    if (value >= 1 && value <= 7) return DAY_CODES[value - 1]
    return ''
  }

  const raw = String(value).trim()
  if (!raw) return ''
  if (/^[0-9]$/.test(raw)) {
    const numeric = Number(raw)
    if (numeric === 0) return 'SU'
    if (numeric >= 1 && numeric <= 7) return DAY_CODES[numeric - 1]
  }
  if (DAY_CODES.includes(raw.toUpperCase())) return raw.toUpperCase()
  return ITALIAN_DAYS[raw.toLowerCase()] || ''
}

function normalizeDays(source) {
  const list = Array.isArray(source)
    ? source
    : String(source || '')
        .split(/[,;|\s]+/)
        .filter(Boolean)
  return DAY_CODES.filter((code) => list.map(dayCode).includes(code))
}

export function parseRRule(value) {
  const result = { days: [], interval: 1, until: null, raw: value || '' }
  if (!value) return result

  String(value)
    .replace(/^RRULE:/i, '')
    .split(';')
    .forEach((part) => {
      const [rawKey, rawValue] = part.split('=')
      if (!rawKey || !rawValue) return
      const key = rawKey.toUpperCase()
      if (key === 'BYDAY') result.days = normalizeDays(rawValue)
      if (key === 'INTERVAL') result.interval = toNumber(rawValue) || 1
      if (key === 'UNTIL') result.until = rawValue
    })

  return result
}

export function buildRRule(days = [], interval = 1) {
  const selected = DAY_CODES.filter((code) => days.includes(code))
  if (!selected.length) return ''
  const parts = ['FREQ=WEEKLY']
  const weeks = Math.max(1, Number(interval) || 1)
  if (weeks > 1) parts.push(`INTERVAL=${weeks}`)
  parts.push(`BYDAY=${selected.join(',')}`)
  return parts.join(';')
}

const DAY_NUMBERS = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 }

function daysToNumbers(days = []) {
  return DAY_CODES.filter((code) => days.includes(code))
    .map((code) => DAY_NUMBERS[code])
    .filter(Boolean)
    .join(',')
}

export function buildAperturaPayload(form = {}) {
  return {
    nome: text(form.nome) || 'Apertura',
    giorni_settimana: daysToNumbers(form.days),
    intervallo_settimane: Math.max(1, Number(form.interval) || 1),
    data_inizio: form.validFrom || todayISO(),
    data_fine: form.validTo || null,
    ora_inizio: form.oraInizio || null,
    ora_fine: form.oraFine || null,
    slot_minuti: toNumber(form.slot) ?? 3,
    max_per_slot: toNumber(form.maxPerSlot) ?? 3,
    attivo: true
  }
}

export function buildEccezionePayload(form = {}) {
  const cancelled = form.tipo === 'cancellata'
  const date = form.date || todayISO()
  return {
    calendario: form.aperturaId || null,
    data_originale: date,
    tipo: form.tipo,
    nuova_data: cancelled ? null : form.newDate || date,
    nuova_ora_inizio: !cancelled && form.newStart ? form.newStart : null,
    nuova_ora_fine: !cancelled && form.newEnd ? form.newEnd : null,
    note: text(form.note) || null
  }
}

export function isValidEmail(value) {
  return EMAIL_PATTERN.test(String(value || '').trim())
}

export function buildVolunteerPayload(form = {}) {
  return {
    nome: text(form.nome, form.firstName),
    cognome: text(form.cognome) || null,
    email: text(form.email).toLowerCase() || null,
    telefono: text(form.telefono) || null,
    stato: text(form.stato) || 'attivo',
    note: text(form.note) || null
  }
}

export function buildUserPayload(form = {}) {
  const payload = {
    email: text(form.email).toLowerCase(),
    password: String(form.password || '')
  }

  const firstName = text(form.firstName, form.first_name)
  const lastName = text(form.lastName, form.last_name)
  const level = normalizeLevel(form.level)
  const volontarioId = text(form.volontarioId, form.volontario_id)

  if (firstName) payload.first_name = firstName
  if (lastName) payload.last_name = lastName
  if (level) payload.level = level
  if (volontarioId) payload.volontario_id = volontarioId

  return payload
}


const ASSISTITO_STATUS = {
  attivo: {
    label: 'Attivo',
    classes: 'bg-positive-soft text-positive-strong',
    color: 'positive',
    icon: 'check_circle'
  },
  sospeso: {
    label: 'Sospeso',
    classes: 'bg-warning-soft text-warning-strong',
    color: 'warning',
    icon: 'pause_circle'
  },
  terminato: {
    label: 'Terminato',
    classes: 'bg-surface-alt text-muted',
    color: 'grey',
    icon: 'block'
  },
  in_valutazione: {
    label: 'In valutazione',
    classes: 'bg-primary-soft text-primary-strong',
    color: 'primary',
    icon: 'hourglass_top'
  },
  riaperto: {
    label: 'Riaperto',
    classes: 'bg-primary-soft text-primary-strong',
    color: 'primary',
    icon: 'replay'
  }
}

const VOLUNTEER_STATUS = {
  attivo: {
    label: 'Attivo',
    classes: 'bg-positive-soft text-positive-strong',
    color: 'positive',
    icon: 'check_circle'
  },
  da_verificare: {
    label: 'Da verificare',
    classes: 'bg-warning-soft text-warning-strong',
    color: 'warning',
    icon: 'pending'
  },
  sospeso: {
    label: 'Sospeso',
    classes: 'bg-negative-soft text-negative-strong',
    color: 'negative',
    icon: 'pause_circle'
  }
}

const BOOKING_STATUS = {
  attiva: {
    label: 'In attesa',
    classes: 'bg-primary-soft text-primary-strong',
    color: 'primary',
    icon: 'schedule',
    outcome: 'attesa'
  },
  prenotata: {
    label: 'In attesa',
    classes: 'bg-primary-soft text-primary-strong',
    color: 'primary',
    icon: 'schedule',
    outcome: 'attesa'
  },
  confermata: {
    label: 'Confermata',
    classes: 'bg-primary-soft text-primary-strong',
    color: 'primary',
    icon: 'schedule',
    outcome: 'attesa'
  },
  consegnato: {
    label: 'Consegnato',
    classes: 'bg-positive-soft text-positive-strong',
    color: 'positive',
    icon: 'check_circle',
    outcome: 'consegnato'
  },
  consegnata: {
    label: 'Consegnato',
    classes: 'bg-positive-soft text-positive-strong',
    color: 'positive',
    icon: 'check_circle',
    outcome: 'consegnato'
  },
  ritirata: {
    label: 'Consegnato',
    classes: 'bg-positive-soft text-positive-strong',
    color: 'positive',
    icon: 'check_circle',
    outcome: 'consegnato'
  },
  ritirato: {
    label: 'Consegnato',
    classes: 'bg-positive-soft text-positive-strong',
    color: 'positive',
    icon: 'check_circle',
    outcome: 'consegnato'
  },
  non_venuto: {
    label: 'Non ritira',
    classes: 'bg-negative-soft text-negative-strong',
    color: 'negative',
    icon: 'person_off',
    outcome: 'non_venuto'
  },
  non_ritirata: {
    label: 'Non ritira',
    classes: 'bg-negative-soft text-negative-strong',
    color: 'negative',
    icon: 'person_off',
    outcome: 'non_venuto'
  },
  non_ritirato: {
    label: 'Non ritira',
    classes: 'bg-negative-soft text-negative-strong',
    color: 'negative',
    icon: 'person_off',
    outcome: 'non_venuto'
  },
  annullata: {
    label: 'Annullata',
    classes: 'bg-surface-alt text-muted',
    color: 'grey',
    icon: 'event_busy',
    outcome: 'annullata'
  },
  annullato: {
    label: 'Annullato',
    classes: 'bg-surface-alt text-muted',
    color: 'grey',
    icon: 'event_busy',
    outcome: 'annullato'
  }
}

export function statusInfo(kind, status) {
  const key = String(status || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
  const map =
    kind === 'assistito'
      ? ASSISTITO_STATUS
      : kind === 'volontario'
        ? VOLUNTEER_STATUS
        : BOOKING_STATUS
  if (map[key]) return map[key]
  return {
    label: key ? capitalize(key) : 'Non indicato',
    classes: 'bg-surface-alt text-muted',
    color: 'grey',
    icon: 'info_outline',
    outcome: key || 'unknown'
  }
}

function normalizeVolontario(value) {
  if (!value) return null
  if (typeof value === 'string') {
    return { id: null, email: value, nome: '', firstName: '', cognome: '', nomeCompleto: '' }
  }
  const rawNome = text(value.nome, value.first_name)
  const rawCognome = text(value.cognome, value.last_name)
  let firstName = rawNome
  let cognome = rawCognome
  if (!cognome && firstName.includes(' ')) {
    const parts = firstName.split(/\s+/)
    cognome = parts.pop()
    firstName = parts.join(' ')
  }
  const nomeCompleto = text(
    value.nome_completo,
    [firstName, cognome].filter(Boolean).join(' '),
    rawNome
  )
  return {
    id: value.id || null,
    email: text(value.email, value.mail, value.user_email),
    nome: nomeCompleto,
    firstName,
    cognome,
    nomeCompleto
  }
}

export function normalizeAssistitoRef(value) {
  if (!value) return null
  if (typeof value === 'string') return { id: value, codice: '', referente: '' }

  const referente = text(
    value.nome_referente,
    value.denominazione,
    [value.nome, value.cognome].filter(Boolean).join(' '),
    value.referente?.nome,
    value.referente?.denominazione
  )

  return {
    id: value.id || null,
    codice: text(value.codice, value.codice_esterno, value.codice_assistito, value.code),
    referente,
    tipo: text(value.tipo, value.tipo_nucleo),
    stato: text(value.stato, value.status),
    indirizzo: text(
      value.indirizzo,
      [value.via, value.cap, value.citta].filter(Boolean).join(' '),
      value.contatto?.indirizzo
    ),
    telefono: text(
      value.telefono,
      value.phone,
      value.cellulare,
      value.contatto?.telefono,
      Array.isArray(value.contatti)
        ? value.contatti.map((contatto) => contatto?.telefono).find(Boolean)
        : ''
    ),
    zona: text(value.zona),
    note: text(value.note),
    dataInizio: value.data_inizio || value.dataInizio || null,
    ultimoRitiro:
      value.ultimo_ritiro ||
      value.ultima_consegna ||
      value.last_pickup ||
      value.ultimo_ritiro_data ||
      null
  }
}

export function normalizeAssistito(item) {
  if (!item) return null
  const base = normalizeAssistitoRef(item)
  const ultimoRitiro = base.ultimoRitiro
  return {
    ...base,
    ultimoRitiro:
      ultimoRitiro && typeof ultimoRitiro === 'object'
        ? ultimoRitiro.timestamp || ultimoRitiro.data || ultimoRitiro.date || null
        : ultimoRitiro,
    codiceFiscale: text(item.codice_fiscale, item.codiceFiscale),
    codiceFascicolo: text(item.codice_fascicolo, item.codiceFascicolo),
    dataNascita: item.data_nascita || item.dataNascita || null,
    luogoNascita: text(item.luogo_nascita, item.luogoNascita),
    sesso: text(item.sesso),
    ufficiale: Boolean(item.ufficiale)
  }
}

function normalizeFamilyBookingItem(family, bookingConsegna, mainId, fallbackStatus) {
  const ref = normalizeAssistitoRef(family)
  if (!ref) return null
  const consegna = family?.consegna || (ref.id && ref.id === mainId ? bookingConsegna : null)
  const esito = consegna?.esito || ''
  const info = statusInfo('booking', esito || fallbackStatus)
  return {
    ...ref,
    consegna: consegna || null,
    outcome: esito || 'attesa',
    statusInfo: info
  }
}

export function normalizeBooking(item) {
  if (!item) return null
  const rawStatus = text(
    item.stato,
    item.esito,
    item.consegna?.esito,
    item.status
  )
  const info = statusInfo('booking', rawStatus)
  const assistito = normalizeAssistitoRef(item.assistito)
  const bookingConsegna = item.consegna || null
  const mainId = assistito?.id || (typeof item.assistito === 'string' ? item.assistito : null)
  let famiglie = (Array.isArray(item.famiglie) ? item.famiglie : [])
    .map((family) => normalizeFamilyBookingItem(family, bookingConsegna, mainId, rawStatus))
    .filter(Boolean)
  if (!famiglie.length && assistito) {
    const fallback = normalizeFamilyBookingItem(assistito, bookingConsegna, mainId, rawStatus)
    if (fallback) famiglie = [fallback]
  }
  return {
    id: item.id || item.prenotazione_id || null,
    time: formatTime(
      item.time || item.ora || item.slot_inizio || item.slot?.time || item.turno?.ora_inizio
    ),
    assistito,
    famiglie,
    volontario: normalizeVolontario(item.volontario || item.volunteer || item.email_volontario),
    stato: rawStatus,
    statusInfo: info,
    outcome: info.outcome,
    walkin: Boolean(
      item.walkin ??
        item.walk_in ??
        item.email_inserita === 'walk-in'
    ),
    consegna: item.consegna || null,
    ritiratoDa: text(item.consegna?.ritirato_da, item.ritirato_da),
    delegato: Boolean(item.consegna?.delegato ?? item.delegato),
    note: text(item.note, item.motivo, item.consegna?.motivo)
  }
}

export function distributionRows(bookings = []) {
  const rows = []
  for (const booking of bookings || []) {
    if (!booking) continue
    const families = Array.isArray(booking.famiglie) && booking.famiglie.length
      ? booking.famiglie
      : booking.assistito?.id
        ? [booking.assistito]
        : []
    if (!families.length) {
      rows.push({
        key: `${booking.id}:none`,
        type: 'unassociated',
        booking,
        fullBooking: booking,
        famiglia: null,
        consegna: booking.consegna || null,
        outcome: booking.consegna?.esito || '',
        statusInfo: booking.statusInfo,
        duplicati: [],
        volontari: [],
        ciclo: null,
        time: booking.time || '',
        hasBooking: true,
        hasFamily: false
      })
      continue
    }
    for (const famiglia of families) {
      const consegna = famiglia.consegna || null
      const outcome = consegna?.esito || ''
      rows.push({
        key: `${booking.id}:${famiglia.id}`,
        type: 'assistito',
        assistito: famiglia,
        booking,
        fullBooking: booking,
        famiglia,
        consegna,
        outcome,
        statusInfo: outcome ? statusInfo('booking', outcome) : booking.statusInfo,
        duplicati: [],
        volontari: booking.volontario
          ? [
              {
                id: booking.volontario.id || null,
                nome:
                  booking.volontario.nomeCompleto ||
                  booking.volontario.nome ||
                  booking.volontario.email ||
                  'Volontario',
                email: booking.volontario.email || ''
              }
            ]
          : [],
        ciclo: {
          esito: outcome,
          mancante: !outcome
        },
        time: booking.time || '',
        hasBooking: true,
        hasFamily: true
      })
    }
  }
  return rows
}

export function distributionCountsFromRows(rows = []) {
  return {
    total: rows.filter((row) => row.hasBooking !== false).length,
    consegnati: rows.filter((row) => row.outcome === 'consegnato').length,
    nonVenuti: rows.filter((row) => row.outcome === 'non_venuto').length
  }
}

export function distributionAssistitiRows(distribution = {}) {
  if (distribution.hasAssistiti === false) {
    return distributionRows(distribution.bookings || [])
  }
  const rows = []
  const bookingById = new Map(
    (distribution.bookings || [])
      .filter((booking) => booking?.id)
      .map((booking) => [booking.id, booking])
  )
  for (const assistito of distribution.assistiti || []) {
    const prenotazione = assistito.prenotazione || null
    const consegna = assistito.consegna || null
    const outcome = consegna?.esito || ''
    rows.push({
      key: `assistito:${assistito.id}`,
      type: 'assistito',
      assistito,
      famiglia: {
        id: assistito.id,
        referente: assistito.referente,
        codice: assistito.codice
      },
      booking: prenotazione
        ? {
            id: prenotazione.id,
            time: prenotazione.time,
            end: prenotazione.end,
            stato: prenotazione.stato,
            volontario: prenotazione.volontario,
            walkin: prenotazione.canale === 'staff'
          }
        : null,
      fullBooking: prenotazione ? bookingById.get(prenotazione.id) || null : null,
      duplicati: assistito.duplicati || [],
      consegna,
      outcome,
      statusInfo: outcome ? statusInfo('booking', outcome) : null,
      ciclo: assistito.ciclo || { esito: '', mancante: false },
      volontari: assistito.volontari || [],
      time: prenotazione?.time || '',
      hasBooking: Boolean(prenotazione),
      hasFamily: true
    })
  }
  for (const booking of distribution.bookings || []) {
    const hasFamily = Boolean(booking.assistito?.id || (booking.famiglie || []).length)
    if (hasFamily) continue
    const outcome = booking.consegna?.esito || ''
    rows.push({
      key: `booking:${booking.id}`,
      type: 'unassociated',
      booking,
      fullBooking: booking,
      famiglia: null,
      duplicati: [],
      consegna: booking.consegna || null,
      outcome,
      statusInfo: outcome ? statusInfo('booking', outcome) : booking.statusInfo,
      ciclo: null,
      volontari: booking.volontario
        ? [
            {
              id: booking.volontario.id || null,
              nome:
                booking.volontario.nomeCompleto ||
                booking.volontario.nome ||
                booking.volontario.email ||
                'Volontario',
              email: booking.volontario.email || ''
            }
          ]
        : [],
      time: booking.time || '',
      hasBooking: true,
      hasFamily: false
    })
  }
  return rows.sort((a, b) => {
    const timeA = a.time || '99:99'
    const timeB = b.time || '99:99'
    if (timeA !== timeB) return timeA.localeCompare(timeB)
    return String(a.famiglia?.referente || '').localeCompare(
      String(b.famiglia?.referente || ''),
      'it'
    )
  })
}

export function groupDistributionRowsByTime(rows = []) {
  const groups = []
  for (const row of rows || []) {
    const time = row?.time || row?.booking?.time || ''
    const last = groups[groups.length - 1]
    if (last && last.time === time) {
      last.rows.push(row)
    } else {
      groups.push({ key: `${time || 'senza-orario'}-${groups.length}`, time, rows: [row] })
    }
  }
  return groups
}

export function normalizeOverview(payload) {
  const raw = unwrap(payload) || {}
  const next = raw.prossimo_turno || raw.next_shift || raw.prossimoTurno || null
  return {
    assistitiAttivi: toNumber(
      raw.assistiti_attivi,
      raw.assistiti?.attivi,
      raw.assistitiAttivi
    ),
    prenotazioniOggi: toNumber(
      raw.prenotazioni_oggi,
      raw.prenotazioni?.oggi,
      raw.prenotazioniOggi
    ),
    prossimoTurno: next
      ? {
          date: next.date || next.data || null,
          booked: toNumber(next.booked, next.prenotati, next.prenotazioni),
          max: toNumber(next.max, next.capienza, next.capienza_max)
        }
      : null,
    daRicontattare: toNumber(raw.da_ricontattare, raw.daRicontattare)
  }
}

export function normalizeDistribution(payload) {
  const raw = unwrap(payload) || {}
  const list = collectionFrom(raw, ['bookings', 'prenotazioni', 'items', 'results'])
  const rawGlobal = raw.global || raw.globale || {}
  const cycleDates = Array.isArray(raw.cycle?.dates)
    ? raw.cycle.dates.filter(Boolean)
    : Array.isArray(raw.cycle)
      ? raw.cycle.filter(Boolean)
      : []
  const assistiti = (Array.isArray(raw.assistiti) ? raw.assistiti : []).map((item) => {
    const prenotazione = item.prenotazione
    return {
      id: item.id,
      codice: text(item.codice),
      referente: text(item.nome_referente, item.referente),
      volontari: (Array.isArray(item.volontari) ? item.volontari : []).map((volunteer) => ({
        id: volunteer.id || null,
        nome: text(volunteer.nome, volunteer.email) || 'Volontario',
        email: text(volunteer.email)
      })),
      prenotazione: prenotazione
        ? {
            id: prenotazione.id || null,
            time: formatTime(prenotazione.ora_inizio || prenotazione.time),
            end: formatTime(prenotazione.ora_fine || prenotazione.end),
            stato: text(prenotazione.stato),
            canale: text(prenotazione.canale),
            volontario: normalizeVolontario(prenotazione.volontario)
          }
        : null,
      duplicati: (Array.isArray(item.duplicati) ? item.duplicati : []).map((dup) => ({
        id: dup.id || null,
        time: formatTime(dup.ora_inizio || dup.time),
        end: formatTime(dup.ora_fine || dup.end),
        stato: text(dup.stato),
        volontario: normalizeVolontario(dup.volontario)
      })),
      consegna: item.consegna || null,
      ciclo: {
        esito: text(item.ciclo?.esito),
        mancante: Boolean(item.ciclo?.mancante)
      }
    }
  })
  return {
    date: typeof raw.date === 'string' ? raw.date : null,
    cycleDates,
    hasAssistiti: Array.isArray(raw.assistiti),
    hasGlobal: Boolean(raw.global || raw.globale),
    assistiti,
    global: {
      assistitiAttivi: toNumber(
        rawGlobal.assistiti_attivi,
        rawGlobal.assistitiAttivi,
        0
      ),
      ritiratiCiclo: toNumber(
        rawGlobal.ritirati_ciclo,
        rawGlobal.ritiratiCiclo,
        0
      ),
      nonRitiraCiclo: toNumber(
        rawGlobal.non_ritira_ciclo,
        rawGlobal.nonRitiraCiclo,
        0
      ),
      senzaNotizie: toNumber(
        rawGlobal.senza_notizie,
        rawGlobal.senzaNotizie,
        0
      )
    },
    bookings: list.map(normalizeBooking).filter(Boolean)
  }
}

export function normalizeAssistiti(payload) {
  const raw = unwrap(payload)
  const collator = new Intl.Collator('it-IT', { sensitivity: 'base' })
  return collectionFrom(raw, ['assistiti', 'items', 'results'])
    .map(normalizeAssistito)
    .filter(Boolean)
    .sort((first, second) =>
      collator.compare(first.referente || '', second.referente || '')
    )
}

export function normalizeApertura(item) {
  if (!item) return null
  const rrule = text(item.rrule, item.rrule_string, item.recurrence)
  const parsed = parseRRule(rrule)
  const days = normalizeDays(
    item.giorni_settimana || item.weekdays || item.giorni || parsed.days
  )
  return {
    id: item.id || null,
    nome: text(item.nome, item.name) || 'Apertura',
    rrule,
    days,
    interval: toNumber(
      item.intervallo_settimane,
      item.interval_weeks,
      item.interval,
      parsed.interval
    ) || 1,
    timezone: text(item.timezone, item.fuso) || 'Europe/Rome',
    oraInizio: item.ora_inizio || item.oraInizio || item.start_time || null,
    oraFine: item.ora_fine || item.oraFine || item.end_time || null,
    slot: toNumber(
      item.duration_min,
      item.slot_minuti,
      item.slot_minutes,
      item.slot_duration_min
    ),
    maxPerSlot: toNumber(
      item.max_per_slot,
      item.max_slot,
      item.capienza_slot,
      item.max_perSlot
    ),
    validFrom: item.valid_from || item.data_inizio || item.start_date || null,
    validTo: item.valid_to || item.data_fine || item.end_date || null,
    attivo: item.attivo !== false && item.attivo !== 0 && item.active !== false
  }
}

export function normalizeEccezione(item) {
  if (!item) return null
  const calendar = item.calendario
  return {
    id: item.id || null,
    calendarioId: typeof calendar === 'object' ? calendar?.id || null : calendar || null,
    calendarioNome:
      typeof calendar === 'object'
        ? text(calendar?.nome, calendar?.name)
        : text(item.calendario_nome),
    occurrenceDate:
      item.occurrence_date ||
      item.data_occorrenza ||
      item.data_originale ||
      item.data ||
      item.date ||
      null,
    tipo: text(item.tipo, item.type),
    newDate: item.nuova_data || item.new_date || null,
    newStart: item.nuova_ora_inizio || item.new_start || item.nuovo_inizio || null,
    newEnd: item.nuova_ora_fine || item.new_end || item.nuovo_fine || null,
    note: text(item.note, item.nota)
  }
}

export function normalizeCalendar(payload) {
  const raw = unwrap(payload)
  const apertures = Array.isArray(raw)
    ? raw
    : collectionFrom(raw, [
        'aperture',
        'calendars',
        'calendari',
        'calendario_aperture',
        'regole',
        'rules',
        'items'
      ])
  const exceptions = Array.isArray(raw)
    ? []
    : collectionFrom(raw, ['eccezioni', 'eccezioni_calendario', 'exceptions', 'items_eccezioni'])
  const source = raw && !Array.isArray(raw) ? raw : {}
  return {
    aperture: apertures.map(normalizeApertura).filter(Boolean),
    eccezioni: exceptions.map(normalizeEccezione).filter(Boolean),
    bookingsByDate: source.bookings_by_date || source.bookingsByDate || {},
    whatsapp: text(source.whatsapp, source.numero_whatsapp, source.telefono)
  }
}

export function normalizePrenotazioniStorico(payload) {
  const raw = unwrap(payload)
  return collectionFrom(raw, ['prenotazioni', 'items', 'results']).map((item) => ({
    id: item.id,
    date: item.data || item.turno?.data || item.slot_inizio || null,
    time: formatTime(
      item.ora_inizio || item.time || item.slot_inizio || item.turno?.ora_inizio
    ),
    fine: formatTime(item.ora_fine),
    stato: text(item.stato, item.status),
    canale: text(item.canale, item.channel),
    note: text(item.note),
    statusInfo: statusInfo('booking', text(item.stato, item.status))
  }))
}

export function normalizeConsegneStorico(payload) {
  const raw = unwrap(payload)
  return collectionFrom(raw, ['consegne', 'items', 'results']).map((item) => ({
    id: item.id,
    date: item.data || item.turno?.data || item.timestamp || null,
    time: formatTime(item.ora_inizio || item.time || item.timestamp),
    esito: text(item.esito, item.outcome),
    motivo: text(item.motivo, item.reason),
    operatore: text(item.operatore),
    ritiratoDa: text(item.ritirato_da),
    delegato: Boolean(item.delegato),
    note: text(item.note),
    statusInfo: statusInfo('booking', text(item.esito, item.outcome))
  }))
}

export function normalizeAssistitoHistory(payload) {
  return {
    prenotazioni: normalizePrenotazioniStorico(payload),
    consegne: normalizeConsegneStorico(payload)
  }
}

function normalizeUserSummary(value) {
  if (!value) return null
  if (typeof value === 'string') return { id: value, email: '', nome: '' }
  const firstName = text(value.first_name, value.firstName)
  const lastName = text(value.last_name, value.lastName)
  return {
    id: value.id || null,
    email: text(value.email),
    nome: text([firstName, lastName].filter(Boolean).join(' '))
  }
}

export function normalizeVolunteer(item) {
  if (!item) return null
  const user = item.user || item.account || null
  const summary = normalizeUserSummary(user)
  let firstName = text(item.nome, item.first_name)
  let cognome = text(item.cognome, item.last_name)
  // Compatibilità con record legacy che avevano il nome completo in `nome`.
  if (!cognome && firstName.includes(' ')) {
    const parts = firstName.split(/\s+/)
    cognome = parts.pop()
    firstName = parts.join(' ')
  }
  const fullName =
    text(item.nome_completo, [firstName, cognome].filter(Boolean).join(' '), firstName) ||
    ''
  return {
    id: item.id || null,
    nome: fullName,
    firstName,
    cognome,
    email: text(item.email),
    telefono: text(item.telefono, item.phone, item.cellulare),
    stato: text(item.stato, item.status) || 'attivo',
    note: text(item.note),
    userId: item.user_id || summary?.id || null,
    user: summary
  }
}

export function normalizeVolunteers(payload) {
  const raw = unwrap(payload)
  const collator = new Intl.Collator('it-IT', { sensitivity: 'base' })
  return collectionFrom(raw, ['volunteers', 'volontari', 'items', 'results'])
    .map(normalizeVolunteer)
    .filter(Boolean)
    .sort((first, second) =>
      collator.compare(first.cognome || '', second.cognome || '') ||
      collator.compare(first.firstName || '', second.firstName || '')
    )
}

export function normalizeAssignment(item) {
  if (!item) return null
  return {
    id: item.id || null,
    volontario: normalizeVolunteer(item.volontario),
    assistito: normalizeAssistitoRef(item.assistito)
  }
}

export function normalizeAssignments(payload) {
  const raw = unwrap(payload)
  return collectionFrom(raw, ['assignments', 'assegnazioni', 'items', 'results'])
    .map(normalizeAssignment)
    .filter(Boolean)
}

export function normalizeUser(item) {
  if (!item) return null
  const firstName = text(item.first_name, item.firstName)
  const lastName = text(item.last_name, item.lastName)
  return {
    id: item.id || null,
    email: text(item.email),
    firstName,
    lastName,
    name: text([firstName, lastName].filter(Boolean).join(' '), item.email),
    level: normalizeLevel(item.level),
    roleName: text(item.role_name, item.roleName),
    status: text(item.status),
    mustChangePassword: Boolean(item.must_change_password),
    directusAdmin: Boolean(item.directus_admin),
    lastDirectusAdmin: Boolean(item.last_directus_admin),
    volontario: item.volontario ? normalizeVolunteer(item.volontario) : null
  }
}

export function normalizeUsers(payload) {
  const raw = unwrap(payload)
  const collator = new Intl.Collator('it-IT', { sensitivity: 'base' })
  return collectionFrom(raw, ['users', 'utenti', 'items', 'results'])
    .map(normalizeUser)
    .filter(Boolean)
    .sort((first, second) => collator.compare(first.name || '', second.name || ''))
}


export function normalizeStats(payload) {
  const raw = unwrap(payload) || {}
  const flat = flattenNumbers(raw)
  const consumed = new Set()

  function pick(...paths) {
    for (const path of paths) {
      if (Object.prototype.hasOwnProperty.call(flat, path)) {
        consumed.add(path)
        return flat[path]
      }
    }
    return null
  }

  const attivi = pick(
    'assistiti_attivi',
    'assistiti.per_stato.attivo',
    'assistiti.attivi',
    'attivi',
    'totale_assistiti_attivi'
  )
  const sospesi = pick('assistiti_sospesi', 'assistiti.per_stato.sospeso', 'assistiti.sospesi', 'sospesi')
  const terminati = pick(
    'assistiti_terminati',
    'assistiti.per_stato.terminato',
    'assistiti.terminati',
    'terminati'
  )
  const valutazione = pick(
    'assistiti_in_valutazione',
    'assistiti.per_stato.in_valutazione',
    'assistiti.in_valutazione',
    'in_valutazione'
  )
  const prenotazioni = pick(
    'prenotazioni_oggi',
    'prenotazioni.totale',
    'prenotazioni.attive_future',
    'prenotazioni.totali',
    'prenotazioni_attive',
    'prenotazioni'
  )
  const consegnati = pick(
    'consegnati',
    'consegne.per_esito.consegnato',
    'consegne.consegnati',
    'consegne.consegnate',
    'esiti.consegnati',
    'distribuzione.consegnati'
  )
  const nonVenuti = pick(
    'non_venuti',
    'consegne.per_esito.non_venuto',
    'consegne.non_venuti',
    'esiti.non_venuti',
    'distribuzione.non_venuti'
  )
  const ricontattare = pick('da_ricontattare', 'ricontattare')
  const documentiScaduti = pick('documenti_scaduti', 'documenti.scaduti')
  const tassoRaw = pick('tasso_presenza', 'presenza.tasso', 'percentuale_presenza', 'presenza.percentuale')
  const tasso = tassoRaw == null
    ? null
    : tassoRaw <= 1
      ? Math.round(tassoRaw * 1000) / 10
      : tassoRaw

  const tiles = []
  const addTile = (key, label, value, icon, color, options = {}) => {
    if (value == null) return
    tiles.push({ key, label, value, icon, color, ...options })
  }

  addTile('attivi', 'Assistiti attivi', attivi, 'groups', 'primary', { to: '/assistiti' })
  addTile('sospesi', 'Assistiti sospesi', sospesi, 'pause_circle', 'warning')
  addTile('terminati', 'Assistiti terminati', terminati, 'inventory_2', 'grey')
  addTile('valutazione', 'In valutazione', valutazione, 'hourglass_top', 'primary')
  addTile('prenotazioni', 'Prenotazioni', prenotazioni, 'event_available', 'primary', {
    to: '/distribuzione'
  })
  addTile('consegnati', 'Consegnati', consegnati, 'check_circle', 'positive')
  addTile('nonVenuti', 'Non venuti', nonVenuti, 'person_off', 'negative')
  addTile('ricontattare', 'Da ricontattare', ricontattare, 'support_agent', 'warning', {
    to: '/assistiti'
  })
  addTile('documenti', 'Documenti scaduti', documentiScaduti, 'warning', 'warning')
  addTile('tasso', 'Tasso di presenza', tasso, 'percent', 'primary', { unit: '%' })

  const assistitiItems = [
    { label: 'Attivi', value: attivi, color: 'primary' },
    { label: 'Sospesi', value: sospesi, color: 'warning' },
    { label: 'Terminati', value: terminati, color: 'grey' },
    { label: 'In valutazione', value: valutazione, color: 'primary' }
  ].filter((item) => item.value != null && item.value >= 0)
  const assistitiTotal = assistitiItems.reduce((sum, item) => sum + item.value, 0)

  const esitiItems = [
    { label: 'Consegnati', value: consegnati, color: 'positive' },
    { label: 'Non venuti', value: nonVenuti, color: 'negative' }
  ].filter((item) => item.value != null && item.value >= 0)
  const esitiTotal = esitiItems.reduce((sum, item) => sum + item.value, 0)

  const extras = Object.entries(flat)
    .filter(([path]) => !consumed.has(path))
    .filter(([path]) => !/\.id$|^id$/.test(path))
    .slice(0, 8)
    .map(([path, value]) => ({ key: path, label: humanizeKey(path), value }))

  return {
    tiles,
    assistiti: {
      total: assistitiTotal,
      items: assistitiItems.map((item) => ({
        ...item,
        percent: assistitiTotal > 0 ? (item.value / assistitiTotal) * 100 : 0
      }))
    },
    esiti: {
      total: esitiTotal,
      items: esitiItems.map((item) => ({
        ...item,
        percent: esitiTotal > 0 ? (item.value / esitiTotal) * 100 : 0
      }))
    },
    extras,
    hasData: tiles.length > 0 || extras.length > 0
  }
}

export function apiErrorMessage(error, fallback = 'Si è verificato un errore. Riprova.') {
  const data = error?.response?.data
  return (
    data?.errors?.[0]?.message ||
    data?.message ||
    data?.error ||
    error?.message ||
    fallback
  )
}
