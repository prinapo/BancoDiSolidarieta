const TIPI = ['famiglia', 'singolo']
const STATI = ['attivo', 'sospeso', 'terminato']
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

export function normalizeStato(value) {
  return clean(value).toLowerCase().replace(/[\s-]+/g, '_')
}

export function assistitoToForm(assistito = {}) {
  const source = assistito || {}
  return {
    codice: clean(source.codice),
    nome_referente: clean(source.referente),
    tipo: TIPI.includes(source.tipo) ? source.tipo : 'famiglia',
    stato: STATI.includes(normalizeStato(source.stato))
      ? normalizeStato(source.stato)
      : 'attivo',
    indirizzo: clean(source.indirizzo),
    telefono: clean(source.telefono),
    note: clean(source.note),
    codice_fiscale: clean(source.codiceFiscale).toUpperCase(),
    data_nascita: source.dataNascita || '',
    luogo_nascita: clean(source.luogoNascita),
    sesso: clean(source.sesso)
  }
}

export function buildAssistitoPayload(form = {}) {
  return {
    codice: clean(form.codice) || null,
    nome_referente: clean(form.nome_referente ?? form.referente),
    tipo: clean(form.tipo) || 'famiglia',
    stato: normalizeStato(form.stato) || 'attivo',
    indirizzo: clean(form.indirizzo) || null,
    telefono: clean(form.telefono) || null,
    note: clean(form.note) || null,
    codice_fiscale: clean(form.codice_fiscale ?? form.codiceFiscale).toUpperCase() || null,
    data_nascita: clean(form.data_nascita ?? form.dataNascita) || null,
    luogo_nascita: clean(form.luogo_nascita ?? form.luogoNascita) || null,
    sesso: clean(form.sesso) || null
  }
}

export function validateAssistitoPayload(payload = {}, { requireCode = false } = {}) {
  if (requireCode && !payload.codice) return 'Il codice è obbligatorio.'
  if (payload.codice && payload.codice.length > 50) return 'Codice troppo lungo (max 50).'
  if (!payload.nome_referente) return 'Il nome del referente è obbligatorio.'
  if (payload.nome_referente.length > 255) return 'Nome referente troppo lungo (max 255).'
  if (!TIPI.includes(payload.tipo)) return 'Tipo non valido (famiglia, singolo).'
  if (!STATI.includes(payload.stato)) return 'Stato non valido (attivo, sospeso, terminato).'
  if (payload.indirizzo && payload.indirizzo.length > 255) {
    return 'Indirizzo troppo lungo (max 255).'
  }
  if (payload.telefono && payload.telefono.length > 50) {
    return 'Telefono troppo lungo (max 50).'
  }
  if (payload.codice_fiscale && payload.codice_fiscale.length > 16) {
    return 'Codice fiscale troppo lungo (max 16).'
  }
  if (payload.data_nascita && !DATE_RE.test(payload.data_nascita)) {
    return 'Data di nascita non valida.'
  }
  if (payload.luogo_nascita && payload.luogo_nascita.length > 100) {
    return 'Luogo di nascita troppo lungo (max 100).'
  }
  if (payload.sesso && payload.sesso.length > 20) {
    return 'Sesso troppo lungo (max 20).'
  }
  return ''
}

export function filterAssistiti(list = [], { search = '', onlyActive = true, status = '' } = {}) {
  const term = clean(search).toLowerCase()
  const wanted = normalizeStato(status)

  return list.filter((assistito) => {
    const stato = normalizeStato(assistito.stato)
    if (onlyActive && stato !== 'attivo') return false
    if (!onlyActive && wanted && stato !== wanted) return false
    if (!term) return true
    return [
      assistito.codice,
      assistito.referente,
      assistito.tipo,
      assistito.indirizzo,
      assistito.telefono,
      assistito.zona,
      assistito.stato,
      assistito.codiceFiscale,
      assistito.luogoNascita
    ].some((value) => String(value || '').toLowerCase().includes(term))
  })
}

export const ASSISTITO_TIPI = Object.freeze(TIPI)
export const ASSISTITO_STATI = Object.freeze(STATI)
