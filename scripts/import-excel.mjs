#!/usr/bin/env node
/**
 * Import assistiti da CSV verso Directus.
 *
 * Default: dry-run. Non chiama l'API e non scrive nulla su Directus.
 * Con --apply: crea i record validi, saltando i codici già esistenti.
 *
 * Uso:
 *   node scripts/import-excel.mjs --file assistiti.csv
 *   DIRECTUS_URL=https://... DIRECTUS_TOKEN=... \
 *     node scripts/import-excel.mjs --file assistiti.csv --apply
 *
 * Variabili:
 *   DIRECTUS_URL         base URL Directus (default http://127.0.0.1:8057)
 *   DIRECTUS_TOKEN       token con permessi di creazione su assistiti
 *   DIRECTUS_COLLECTION  collezione (default assistiti)
 *
 * Non inserire CSV reali, report con dati reali o token nel repository.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import process from 'node:process'

const REQUIRED_COLUMNS = ['codice', 'cognome', 'nome', 'indirizzo']
const DEFAULT_URL = process.env.DIRECTUS_URL || 'http://127.0.0.1:8057'
const DEFAULT_COLLECTION = process.env.DIRECTUS_COLLECTION || 'assistiti'
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/

function usage() {
  console.log(`
Import assistiti da CSV verso Directus.

Uso:
  node scripts/import-excel.mjs --file <file.csv> [opzioni]

Opzioni:
  --file <path>          CSV da importare (obbligatorio)
  --report <path>        report JSON (default import-reports/import-<timestamp>.json)
  --apply                crea i record su Directus (default: dry-run)
  --url <url>            base URL Directus (default: DIRECTUS_URL o http://127.0.0.1:8057)
  --token <token>        token Directus (preferire la variabile DIRECTUS_TOKEN)
  --collection <nome>    collezione Directus (default: assistiti)
  --delimiter <char>     separatore CSV (default: rilevato tra , ; tab)
  --help                 mostra questo aiuto

Esempi:
  node scripts/import-excel.mjs --file /tmp/assistiti.csv
  DIRECTUS_URL=https://banco.example.org/api DIRECTUS_TOKEN=... \\
    node scripts/import-excel.mjs --file /tmp/assistiti.csv --apply

Il dry-run produce solo il report. Con --apply i codici già presenti vengono
saltati; il comando non aggiorna e non cancella record esistenti.
`)
}

function parseArgs(argv) {
  const opts = {
    file: null,
    report: null,
    apply: false,
    url: DEFAULT_URL,
    token: process.env.DIRECTUS_TOKEN || '',
    collection: DEFAULT_COLLECTION,
    delimiter: null,
    help: false
  }

  const takeValue = (arg, index) => {
    const eq = arg.indexOf('=')
    if (eq !== -1) return { value: arg.slice(eq + 1), next: index }
    const value = argv[index + 1]
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Valore mancante per ${arg}`)
    }
    return { value, next: index + 1 }
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') {
      opts.help = true
    } else if (arg === '--apply') {
      opts.apply = true
    } else if (arg === '--file' || arg.startsWith('--file=')) {
      const parsed = takeValue(arg, i)
      opts.file = parsed.value
      i = parsed.next
    } else if (arg === '--report' || arg.startsWith('--report=')) {
      const parsed = takeValue(arg, i)
      opts.report = parsed.value
      i = parsed.next
    } else if (arg === '--url' || arg.startsWith('--url=')) {
      const parsed = takeValue(arg, i)
      opts.url = parsed.value
      i = parsed.next
    } else if (arg === '--token' || arg.startsWith('--token=')) {
      const parsed = takeValue(arg, i)
      opts.token = parsed.value
      i = parsed.next
    } else if (arg === '--collection' || arg.startsWith('--collection=')) {
      const parsed = takeValue(arg, i)
      opts.collection = parsed.value
      i = parsed.next
    } else if (arg === '--delimiter' || arg.startsWith('--delimiter=')) {
      const parsed = takeValue(arg, i)
      opts.delimiter = parsed.value === 'tab' ? '\t' : parsed.value
      i = parsed.next
    } else if (!arg.startsWith('-') && !opts.file) {
      opts.file = arg
    } else {
      throw new Error(`Opzione non riconosciuta: ${arg}`)
    }
  }

  if (opts.delimiter !== null && opts.delimiter.length !== 1) {
    throw new Error('Il separatore deve essere un singolo carattere (oppure "tab")')
  }

  opts.url = opts.url.replace(/\/+$/, '')
  return opts
}

function detectDelimiter(text) {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] || ''
  const counts = { ',': 0, ';': 0, '\t': 0 }
  let inQuotes = false

  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i]
    if (ch === '"') {
      if (inQuotes && firstLine[i + 1] === '"') {
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (!inQuotes && Object.hasOwn(counts, ch)) {
      counts[ch] += 1
    }
  }

  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
  return best && best[1] > 0 ? best[0] : ','
}

function parseCsv(text, delimiter) {
  const input = text.replace(/^\uFEFF/, '')
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
      continue
    }

    if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(field)
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (ch !== '\r') {
      field += ch
    }
  }

  if (inQuotes) {
    throw new Error('CSV non valido: virgolette non chiuse')
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows
}

function normalizeHeader(value) {
  return String(value ?? '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
}

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function isBlankRow(row) {
  return row.every((cell) => clean(cell) === '')
}

function makeRecord(row, indexes, line) {
  const raw = {}
  for (const column of REQUIRED_COLUMNS) {
    raw[column] = String(row[indexes[column]] ?? '')
  }

  const errors = []
  const warnings = []
  for (const [column, value] of Object.entries(raw)) {
    if (CONTROL_CHARS.test(value)) {
      errors.push(`caratteri di controllo nel campo ${column}`)
    }
  }

  const record = {
    codice: clean(raw.codice),
    cognome: clean(raw.cognome),
    nome: clean(raw.nome),
    indirizzo: clean(raw.indirizzo)
  }
  record.nome_referente = clean(`${record.cognome} ${record.nome}`)

  if (!record.codice) errors.push('codice mancante')
  else if (record.codice.length > 50) errors.push('codice troppo lungo (max 50)')

  if (!record.cognome) errors.push('cognome mancante')
  else if (record.cognome.length > 100) errors.push('cognome troppo lungo (max 100)')

  if (!record.nome) errors.push('nome mancante')
  else if (record.nome.length > 100) errors.push('nome troppo lungo (max 100)')

  if (!record.indirizzo) errors.push('indirizzo mancante')
  else if (record.indirizzo.length > 255) errors.push('indirizzo troppo lungo (max 255)')

  if (record.nome_referente.length > 200) {
    errors.push('nome referente troppo lungo (max 200)')
  }

  if (row.length > REQUIRED_COLUMNS.length) {
    warnings.push('colonne extra ignorate')
  } else if (row.length < REQUIRED_COLUMNS.length) {
    warnings.push(`riga con ${row.length} colonne invece di ${REQUIRED_COLUMNS.length}`)
  }

  return { line, record, errors, warnings, payload: null, status: 'valid', remote_id: null }
}

function personKey(record) {
  return [record.cognome, record.nome, record.indirizzo]
    .map((value) => value.toLowerCase())
    .join('|')
}

function markDuplicates(records) {
  const byCode = new Map()
  for (const item of records) {
    if (!item.record.codice) continue
    const key = item.record.codice.toUpperCase()
    if (!byCode.has(key)) byCode.set(key, [])
    byCode.get(key).push(item)
  }

  const duplicateGroups = []
  let duplicateCount = 0
  for (const [codice, group] of byCode) {
    if (group.length < 2) continue
    duplicateGroups.push({ codice, lines: group.map((item) => item.line) })
    duplicateCount += group.length
    for (const item of group) {
      item.errors.push(`codice duplicato nel file: ${codice}`)
    }
  }

  const byPerson = new Map()
  for (const item of records) {
    if (!item.record.cognome || !item.record.nome || !item.record.indirizzo) continue
    const key = personKey(item.record)
    if (!byPerson.has(key)) byPerson.set(key, [])
    byPerson.get(key).push(item)
  }

  let possibleDuplicateCount = 0
  for (const group of byPerson.values()) {
    if (group.length < 2) continue
    possibleDuplicateCount += group.length
    for (const item of group) {
      const others = group
        .filter((other) => other !== item)
        .map((other) => other.line)
        .join(', ')
      item.warnings.push(`possibile duplicato con riga/e ${others}`)
    }
  }

  for (const item of records) {
    item.status = item.errors.length > 0 ? 'invalid' : 'valid'
  }

  return { duplicateGroups, duplicateCount, possibleDuplicateCount }
}

function buildPayload(record, fields) {
  const payload = {}

  if (!fields) {
    payload.codice = record.codice
    payload.nome_referente = record.nome_referente
    payload.indirizzo = record.indirizzo
    payload.stato = 'attivo'
    return payload
  }

  if (fields.has('codice')) payload.codice = record.codice
  if (fields.has('nome_referente')) payload.nome_referente = record.nome_referente
  if (fields.has('cognome')) payload.cognome = record.cognome
  if (fields.has('nome')) payload.nome = record.nome
  if (fields.has('indirizzo')) payload.indirizzo = record.indirizzo
  if (fields.has('stato')) payload.stato = 'attivo'
  // "tipo" non viene impostato: lo schema usa il default (famiglia) e il CSV
  // non contiene l'informazione singolo/famiglia.

  return payload
}

function authHeaders(opts) {
  return { Authorization: `Bearer ${opts.token}` }
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.headers || {})
    }
  })
  const text = await response.text()
  let body = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = text
    }
  }

  if (!response.ok) {
    const detail = typeof body === 'string' ? body : JSON.stringify(body)
    throw new Error(`HTTP ${response.status} ${url}: ${String(detail).slice(0, 500)}`)
  }

  return body
}

async function fetchFields(opts) {
  const body = await fetchJson(
    `${opts.url}/fields/${encodeURIComponent(opts.collection)}`,
    { headers: authHeaders(opts) }
  )
  const data = body?.data ?? body

  if (Array.isArray(data)) {
    const fields = data
      .map((item) => (typeof item === 'string' ? item : item?.field))
      .filter(Boolean)
    return new Set(fields)
  }
  if (data && typeof data === 'object') {
    return new Set(Object.keys(data))
  }
  return null
}

async function findExisting(opts, codice) {
  const query = new URLSearchParams()
  query.set('filter[codice][_eq]', codice)
  query.set('limit', '1')
  query.set('fields', 'id,codice')

  const body = await fetchJson(
    `${opts.url}/items/${encodeURIComponent(opts.collection)}?${query.toString()}`,
    { headers: authHeaders(opts) }
  )
  const items = body?.data
  return Array.isArray(items) && items.length > 0 ? items[0] : null
}

async function createRecord(opts, payload) {
  const body = await fetchJson(
    `${opts.url}/items/${encodeURIComponent(opts.collection)}`,
    {
      method: 'POST',
      headers: {
        ...authHeaders(opts),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    }
  )
  return body?.data ?? null
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
}

function reportPath(opts) {
  if (opts.report) return resolve(opts.report)
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  return resolve(process.cwd(), 'import-reports', `import-${stamp}.json`)
}

async function writeReport(report, path) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
}

async function main() {
  let opts
  try {
    opts = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(`[import] ERRORE: ${error.message}`)
    usage()
    process.exit(2)
  }

  if (opts.help) {
    usage()
    return
  }
  if (!opts.file) {
    usage()
    process.exit(2)
  }

  const outputPath = reportPath(opts)
  const baseReport = {
    generated_at: new Date().toISOString(),
    file: basename(opts.file),
    mode: opts.apply ? 'apply' : 'dry-run',
    collection: opts.collection,
    columns: {
      required: REQUIRED_COLUMNS,
      found: [],
      missing: [],
      extra: []
    },
    summary: {
      total: 0,
      valid: 0,
      invalid: 0,
      duplicates_in_file: 0,
      possible_duplicates: 0,
      created: 0,
      skipped_existing: 0,
      failed: 0
    },
    rows: []
  }

  try {
    const text = await readFile(opts.file, 'utf8')
    const delimiter = opts.delimiter || detectDelimiter(text)
    const rawRows = parseCsv(text, delimiter)

    if (rawRows.length === 0) {
      throw new Error('CSV vuoto')
    }

    const header = rawRows[0].map(normalizeHeader)
    const missing = REQUIRED_COLUMNS.filter((column) => !header.includes(column))
    if (missing.length > 0) {
      throw new Error(`Colonne obbligatorie mancanti: ${missing.join(', ')}`)
    }

    const duplicatedHeaders = header.filter(
      (column, index) => column && header.indexOf(column) !== index
    )
    if (duplicatedHeaders.length > 0) {
      throw new Error(`Colonne duplicate nell'intestazione: ${duplicatedHeaders.join(', ')}`)
    }

    const indexes = Object.fromEntries(
      REQUIRED_COLUMNS.map((column) => [column, header.indexOf(column)])
    )
    const extra = header.filter((column) => column && !REQUIRED_COLUMNS.includes(column))

    const records = []
    for (let i = 1; i < rawRows.length; i += 1) {
      if (isBlankRow(rawRows[i])) continue
      records.push(makeRecord(rawRows[i], indexes, i + 1))
    }

    const duplicateInfo = markDuplicates(records)
    const summary = {
      ...baseReport.summary,
      total: records.length,
      valid: records.filter((item) => item.errors.length === 0).length,
      invalid: records.filter((item) => item.errors.length > 0).length,
      duplicates_in_file: duplicateInfo.duplicateCount,
      possible_duplicates: duplicateInfo.possibleDuplicateCount
    }

    let fields = null
    if (opts.apply) {
      if (!opts.token) {
        throw new Error(
          'Token Directus mancante: impostare DIRECTUS_TOKEN o passare il token da riga di comando'
        )
      }
      try {
        fields = await fetchFields(opts)
      } catch (error) {
        console.warn(`[import] ATTENZIONE: introspezione campi non riuscita (${error.message})`)
        console.warn('[import] Uso la mappatura predefinita.')
        fields = null
      }
      if (fields && !fields.has('codice')) {
        throw new Error(`Campo "codice" assente nella collezione ${opts.collection}`)
      }
    }

    for (const item of records) {
      item.payload = buildPayload(item.record, fields)
      if (item.errors.length > 0) {
        item.status = 'invalid'
        continue
      }
      if (!opts.apply) {
        item.status = 'valid'
        continue
      }

      try {
        const existing = await findExisting(opts, item.record.codice)
        if (existing) {
          item.status = 'skipped_existing'
          item.remote_id = existing.id ?? null
          summary.skipped_existing += 1
          continue
        }

        const created = await createRecord(opts, item.payload)
        item.status = 'created'
        item.remote_id = created?.id ?? null
        summary.created += 1
      } catch (error) {
        item.status = 'failed'
        item.errors.push(error.message)
        summary.failed += 1
      }

      await sleep(100)
    }

    const report = {
      ...baseReport,
      delimiter: delimiter === '\t' ? '\\t' : delimiter,
      columns: {
        required: REQUIRED_COLUMNS,
        found: header.filter(Boolean),
        missing: [],
        extra
      },
      duplicates: duplicateInfo.duplicateGroups,
      summary,
      rows: records.map((item) => ({
        line: item.line,
        codice: item.record.codice,
        cognome: item.record.cognome,
        nome: item.record.nome,
        indirizzo: item.record.indirizzo,
        nome_referente: item.record.nome_referente,
        status: item.status,
        errors: item.errors,
        warnings: item.warnings,
        payload: item.payload,
        remote_id: item.remote_id
      }))
    }

    await writeReport(report, outputPath)

    console.log(`[import] Modalità: ${report.mode}`)
    console.log(`[import] Righe: ${summary.total} | valide: ${summary.valid} | invalide: ${summary.invalid}`)
    console.log(
      `[import] Duplicati nel file: ${summary.duplicates_in_file} | possibili duplicati: ${summary.possible_duplicates}`
    )
    if (opts.apply) {
      console.log(
        `[import] Creati: ${summary.created} | già esistenti: ${summary.skipped_existing} | falliti: ${summary.failed}`
      )
    } else {
      console.log('[import] Dry-run: nessuna chiamata API, nessuna scrittura su Directus.')
    }
    console.log(`[import] Report: ${outputPath}`)

    if (summary.invalid > 0 || summary.failed > 0) {
      process.exit(1)
    }
  } catch (error) {
    const report = {
      ...baseReport,
      fatal_error: error.message
    }
    try {
      await writeReport(report, outputPath)
    } catch (writeError) {
      console.error(`[import] Impossibile scrivere il report: ${writeError.message}`)
    }
    console.error(`[import] ERRORE: ${error.message}`)
    console.error(`[import] Report: ${outputPath}`)
    process.exit(2)
  }
}

main()
