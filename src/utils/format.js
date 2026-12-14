const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

const WEEKDAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
const WEEKDAY_LABELS = {
  MO: 'Lun',
  TU: 'Mar',
  WE: 'Mer',
  TH: 'Gio',
  FR: 'Ven',
  SA: 'Sab',
  SU: 'Dom'
}

const WEEKDAY_LONG_LABELS = {
  MO: 'Lunedì',
  TU: 'Martedì',
  WE: 'Mercoledì',
  TH: 'Giovedì',
  FR: 'Venerdì',
  SA: 'Sabato',
  SU: 'Domenica'
}

function toDate(value) {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value

  const raw = String(value).trim()
  if (!raw) return null

  // Le date pure (YYYY-MM-DD) vengono lette a mezzogiorno locale per evitare
  // slittamenti di un giorno dovuti al fuso orario.
  const date = DATE_ONLY.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(raw)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value, options = {}) {
  const date = toDate(value)
  if (!date) return '—'
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...options
  }).format(date)
}

export function formatDateLong(value) {
  return formatDate(value, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

export function formatDateCalendarTitle(value) {
  const date = toDate(value)
  if (!date) return '—'
  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'long'
  }).format(date)
}

export function formatDateFull(value) {
  return formatDate(value, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

export function formatDateShort(value) {
  const date = toDate(value)
  if (!date) return '—'
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date)
}

export function formatTime(value) {
  if (!value) return ''
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return ''
    return new Intl.DateTimeFormat('it-IT', {
      hour: '2-digit',
      minute: '2-digit'
    }).format(value)
  }

  const raw = String(value).trim()
  const afterT = raw.match(/[T\s](\d{1,2}:\d{2})/)
  if (afterT) return afterT[1].padStart(5, '0')
  const plain = raw.match(/^(\d{1,2}:\d{2})/)
  if (plain) return plain[1].padStart(5, '0')
  return ''
}

export function formatDateTime(value) {
  const date = formatDate(value)
  const time = formatTime(value)
  if (date === '—') return '—'
  return time ? `${date} · ${time}` : date
}

export function addDaysISO(value, days) {
  const date = new Date(`${value}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return value
  date.setUTCDate(date.getUTCDate() + Number(days || 0))
  return date.toISOString().slice(0, 10)
}

export function todayISO() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function humanizeKey(key) {
  if (!key) return ''
  const last = String(key).split('.').pop().replace(/_/g, ' ')
  return last.charAt(0).toUpperCase() + last.slice(1)
}

export function weekdayLabel(code, long = false) {
  return (long ? WEEKDAY_LONG_LABELS : WEEKDAY_LABELS)[code] || code || ''
}

export function weekdayCodes() {
  return [...WEEKDAY_CODES]
}

export function formatWeekdays(codes = []) {
  if (!Array.isArray(codes) || !codes.length) return 'Nessun giorno'
  return WEEKDAY_CODES.filter((code) => codes.includes(code))
    .map((code) => weekdayLabel(code))
    .join(', ')
}

export function formatPercent(value, digits = 0) {
  if (value == null || Number.isNaN(Number(value))) return '—'
  return `${Number(value).toFixed(digits)}%`
}

export function clampPercent(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.min(100, Math.max(0, number))
}

export function phoneDigits(value) {
  return String(value || '').replace(/[^\d]/g, '')
}

export function telHref(value) {
  const digits = phoneDigits(value)
  return digits ? `tel:+${digits}` : ''
}

export function whatsappHref(number, message) {
  const digits = phoneDigits(number)
  if (!digits) return ''
  return `https://wa.me/${digits}?text=${encodeURIComponent(message || '')}`
}

export function capitalize(value) {
  if (!value) return ''
  const text = String(value).replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
