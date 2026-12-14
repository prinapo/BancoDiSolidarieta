#!/usr/bin/env node
/**
 * Migra i volontari da un unico campo `nome` ("Nome Cognome") a
 * `nome` + `cognome`, usando il CSV originale come fonte preferita.
 *
 * Default: dry-run. Con --apply scrive su Directus.
 *
 * Uso:
 *   DIRECTUS_URL=http://127.0.0.1:8057 \
 *     node scripts/migrate-volontari-nomi.mjs --file /tmp/contatti.csv
 *
 *   ... --apply
 *
 * In produzione usare un container Node sulla rete `banco_internal` e
 * passare ADMIN_EMAIL/ADMIN_PASSWORD da .env.prod.
 */
import { readFile, writeFile, mkdir, chmod } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { login, request } from './lib/directus.mjs'

const REPORT = '/tmp/opencode/migrate-volontari-report.json'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/

function parseArgs(argv) {
  const opts = { file: null, apply: false, update: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--file') opts.file = argv[++i]
    else if (arg === '--apply') opts.apply = true
    else if (arg === '--update') opts.update = true
    else if (arg === '--help' || arg === '-h') {
      console.log('Uso: node scripts/migrate-volontari-nomi.mjs --file <csv> [--apply] [--update]')
      process.exit(0)
    } else throw new Error(`Opzione non riconosciuta: ${arg}`)
  }
  if (!opts.file) throw new Error('--file obbligatorio')
  return opts
}

function detectDelimiter(text) {
  const line = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] || ''
  const counts = { ',': 0, ';': 0, '\t': 0 }
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') i += 1
      else quoted = !quoted
    } else if (!quoted && Object.hasOwn(counts, ch)) counts[ch] += 1
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] || ','
}

function parseCsv(text, delimiter) {
  const input = text.replace(/^\uFEFF/, '')
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]
    if (quoted) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"'
          i += 1
        } else quoted = false
      } else field += ch
      continue
    }
    if (ch === '"') quoted = true
    else if (ch === delimiter) {
      row.push(field)
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (ch !== '\r') field += ch
  }
  if (quoted) throw new Error('CSV non valido: virgolette non chiuse')
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function normalizeName(value) {
  return clean(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function csvRecords(text) {
  const rows = parseCsv(text, detectDelimiter(text))
  if (!rows.length) throw new Error('CSV vuoto')
  const headers = rows[0].map((value) => clean(value).toLowerCase())
  const indexes = {}
  for (const column of ['nome', 'cognome', 'email']) {
    const index = headers.indexOf(column)
    if (index === -1) throw new Error(`Colonna mancante: ${column}`)
    indexes[column] = index
  }
  return rows.slice(1).map((row) => {
    const nome = clean(row[indexes.nome])
    const cognome = clean(row[indexes.cognome])
    const emails = clean(row[indexes.email])
      .toLowerCase()
      .split(/[,;]+/)
      .map((value) => value.trim())
      .filter((value) => EMAIL_RE.test(value))
    return { nome, cognome, emails, full: `${nome} ${cognome}`.trim() }
  }).filter((record) => record.nome || record.cognome)
}

function currentFullName(volunteer) {
  return volunteer.cognome
    ? `${volunteer.cognome} ${volunteer.nome}`.trim()
    : clean(volunteer.nome)
}

function splitFallback(fullName) {
  const parts = clean(fullName).split(/\s+/).filter(Boolean)
  if (parts.length <= 1) return { nome: parts[0] || '', cognome: null }
  return { nome: parts.slice(0, -1).join(' '), cognome: parts[parts.length - 1] }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const text = await readFile(resolve(opts.file), 'utf8')
  const csv = csvRecords(text)
  const token = await login()
  const { data } = await request('/items/volontari?limit=-1&fields=*', { token })
  const volunteers = data?.data ?? []

  const csvByName = new Map()
  const csvByEmail = new Map()
  for (const record of csv) {
    csvByName.set(normalizeName(record.full), record)
    for (const email of record.emails) {
      if (!csvByEmail.has(email)) csvByEmail.set(email, record)
    }
  }

  const report = {
    file: opts.file,
    mode: opts.apply ? 'apply' : 'dry-run',
    volunteers: volunteers.length,
    csvRows: csv.length,
    matched_name: 0,
    matched_email: 0,
    fallback: 0,
    skipped: 0,
    updated: 0,
    errors: [],
    items: [],
  }

  for (const volunteer of volunteers) {
    if (volunteer.cognome && !opts.update) {
      report.skipped += 1
      report.items.push({ id: volunteer.id, status: 'already_split' })
      continue
    }

    const full = currentFullName(volunteer)
    const email = clean(volunteer.email).toLowerCase()
    let record = csvByName.get(normalizeName(full))
    let status = 'matched_name'
    if (!record && email) {
      record = csvByEmail.get(email)
      status = record ? 'matched_email' : null
    }

    let next
    if (record) {
      next = { nome: record.nome, cognome: record.cognome || null }
      report[status] += 1
    } else {
      next = splitFallback(full)
      report.fallback += 1
      status = 'fallback_split'
    }

    if (!next.nome) {
      report.errors.push({ id: volunteer.id, error: 'nome vuoto' })
      continue
    }
    if (CONTROL_CHARS.test(next.nome) || CONTROL_CHARS.test(next.cognome || '')) {
      report.errors.push({ id: volunteer.id, error: 'caratteri di controllo' })
      continue
    }

    if (!opts.apply) {
      report.items.push({ id: volunteer.id, status, nome: next.nome, cognome: next.cognome })
      continue
    }

    await request(`/items/volontari/${volunteer.id}`, {
      method: 'PATCH',
      token,
      body: { nome: next.nome, cognome: next.cognome },
    })
    report.updated += 1
    report.items.push({ id: volunteer.id, status, nome: next.nome, cognome: next.cognome })
  }

  await mkdir(dirname(REPORT), { recursive: true })
  await writeFile(REPORT, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 })
  await chmod(REPORT, 0o600)

  console.log(
    `Volontari: ${report.volunteers} | CSV: ${report.csvRows} | nome: ${report.matched_name} | email: ${report.matched_email} | fallback: ${report.fallback} | già separati: ${report.skipped} | aggiornati: ${report.updated} | errori: ${report.errors.length}`,
  )
  console.log(`Report: ${REPORT}`)
  if (!opts.apply) console.log('Dry-run: nessuna scrittura. Usa --apply per applicare.')
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
