#!/usr/bin/env node
/**
 * Import volontari da CSV verso Directus.
 *
 * Default: dry-run (nessuna scrittura).
 * Con --apply: crea i volontari mancanti; con --update aggiorna anche quelli
 * già presenti (match per email, altrimenti per nome normalizzato).
 *
 * Regola email condivise: quando più righe hanno la stessa email, l'email
 * resta solo sulla riga "titolare"; le righe con una nota che indica condivisione
 * o prestito ("Condivisa con...", "Prenotato tramite l'email di...") restano
 * senza email. Se il titolare non è determinabile, l'email viene tolta a tutte
 * le righe del gruppo e il caso finisce nel report.
 *
 * Uso:
 *   node scripts/import-volontari.mjs --file originaldata/contatti.csv
 *   DIRECTUS_TOKEN=... node scripts/import-volontari.mjs --file ... --apply
 *
 * Non inserire CSV reali, report con dati reali o token nel repository.
 */
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import process from 'node:process'

const REQUIRED_COLUMNS = ['nome', 'cognome', 'email', 'note']
const DEFAULT_URL = process.env.DIRECTUS_URL || 'http://127.0.0.1:8057'
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SHARED_NOTE_RE = /condivis|tramite l'email|email di|stessa email|stesso indirizzo/i

function usage() {
  console.log(`
Import volontari da CSV verso Directus.

Uso:
  node scripts/import-volontari.mjs --file <file.csv> [opzioni]

Opzioni:
  --file <path>       CSV da importare (obbligatorio)
  --report <path>     report JSON (default /tmp/opencode/import-volontari.json)
  --apply             crea/aggiorna i record su Directus (default: dry-run)
  --update            aggiorna i volontari già presenti
  --url <url>         base URL Directus (default: DIRECTUS_URL o http://127.0.0.1:8057)
  --token <token>     token Directus (preferire DIRECTUS_TOKEN)
  --help              mostra questo aiuto
`)
}

function parseArgs(argv) {
  const opts = {
    file: null,
    report: '/tmp/opencode/import-volontari.json',
    apply: false,
    update: false,
    url: DEFAULT_URL,
    token: process.env.DIRECTUS_TOKEN || ''
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--file') opts.file = argv[++i]
    else if (arg === '--report') opts.report = argv[++i]
    else if (arg === '--url') opts.url = argv[++i]
    else if (arg === '--token') opts.token = argv[++i]
    else if (arg === '--apply') opts.apply = true
    else if (arg === '--update') opts.update = true
    else if (arg === '--help' || arg === '-h') {
      usage()
      process.exit(0)
    } else {
      throw new Error(`Opzione non riconosciuta: ${arg}`)
    }
  }
  if (!opts.file) throw new Error('--file obbligatorio')
  if (opts.apply && !opts.token) throw new Error('Token Directus mancante: impostare DIRECTUS_TOKEN con --apply')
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
      if (inQuotes && firstLine[i + 1] === '"') i += 1
      else inQuotes = !inQuotes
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
        } else inQuotes = false
      } else field += ch
      continue
    }
    if (ch === '"') inQuotes = true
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
  if (inQuotes) throw new Error('CSV non valido: virgolette non chiuse')
  if (field.length > 0 || row.length > 0) {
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

function readRows(text) {
  const delimiter = detectDelimiter(text)
  const rows = parseCsv(text, delimiter)
  if (!rows.length) throw new Error('CSV vuoto')
  const headers = rows[0].map((value) => clean(value).toLowerCase())
  for (const column of REQUIRED_COLUMNS) {
    if (!headers.includes(column)) throw new Error(`Colonna mancante: ${column}`)
  }
  const indexes = Object.fromEntries(REQUIRED_COLUMNS.map((column) => [column, headers.indexOf(column)]))
  return rows
    .slice(1)
    .map((row, index) => {
      const raw = Object.fromEntries(
        REQUIRED_COLUMNS.map((column) => [column, String(row[indexes[column]] ?? '')])
      )
      return { line: index + 2, raw }
    })
    .filter(({ raw }) => REQUIRED_COLUMNS.some((column) => clean(raw[column]) !== ''))
}

function buildRecords(rows) {
  const records = []
  const errors = []
  for (const { line, raw } of rows) {
    const nome = clean(raw.nome)
    const cognome = clean(raw.cognome)
    const emailList = clean(raw.email)
      .toLowerCase()
      .split(/[,;]+/)
      .map((value) => value.trim())
      .filter(Boolean)
    const validEmails = [...new Set(emailList.filter((value) => EMAIL_RE.test(value)))]
    const invalidEmails = emailList.filter((value) => !EMAIL_RE.test(value))
    const email = validEmails[0] || ''
    const note = clean(raw.note)
    const extraEmails = validEmails.slice(1)
    const fullNote = [note, extraEmails.length ? `Altre email: ${extraEmails.join(', ')}` : '']
      .filter(Boolean)
      .join(' — ')
    const record = {
      line,
      nome: clean(`${nome} ${cognome}`),
      nome_raw: nome,
      cognome_raw: cognome,
      email,
      telefono: null,
      stato: 'attivo',
      note: fullNote || null,
      note_raw: note,
      warnings: []
    }
    if (!record.nome) record.warnings.push('nome mancante')
    if (record.nome.length > 255) record.warnings.push('nome troppo lungo (max 255)')
    if (!email && emailList.length) record.warnings.push('nessuna email valida')
    if (invalidEmails.length) record.warnings.push(`${invalidEmails.length} email non valida/e ignorata/e`)
    if (CONTROL_CHARS.test(nome) || CONTROL_CHARS.test(cognome) || CONTROL_CHARS.test(note)) {
      record.warnings.push('caratteri di controllo')
    }
    if (record.warnings.length) {
      errors.push(record)
      continue
    }
    records.push(record)
  }

  // Email condivise: un solo titolare per email.
  const groups = new Map()
  for (const record of records) {
    if (!record.email) continue
    if (!groups.has(record.email)) groups.set(record.email, [])
    groups.get(record.email).push(record)
  }
  const shared = []
  for (const [email, group] of groups) {
    if (group.length < 2) continue
    const borrowers = group.filter((record) => SHARED_NOTE_RE.test(record.note_raw))
    const owners = group.filter((record) => !borrowers.includes(record))
    let owner = null
    if (owners.length === 1) owner = owners[0]
    else if (owners.length > 1) owner = owners[0]
    for (const record of group) {
      if (record === owner) continue
      record.email = ''
      record.warnings.push(
        owner
          ? `email condivisa: mantenuta su ${owner.nome}`
          : 'email condivisa: nessun titolare determinato, email rimossa'
      )
    }
    shared.push({
      email,
      owner: owner ? { nome: owner.nome, line: owner.line } : null,
      stripped: group.filter((record) => record !== owner).map((record) => ({
        nome: record.nome,
        line: record.line
      })),
      ambiguous: !owner || owners.length !== 1
    })
  }

  return { records, errors, shared }
}

async function request(url, token, method, path, body) {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  const text = await response.text()
  const payload = text ? JSON.parse(text) : {}
  if (!response.ok) {
    throw new Error(`${method} ${path}: HTTP ${response.status} ${text}`)
  }
  return payload
}

async function loadExisting(url, token) {
  const payload = await request(
    url,
    token,
    'GET',
    '/items/volontari?limit=-1&fields=id,nome,cognome,email,telefono,stato,note,user_id'
  )
  return payload.data || []
}

function findExisting(record, existing) {
  if (record.email) {
    const byEmail = existing.find(
      (item) => item.email && clean(item.email).toLowerCase() === record.email
    )
    if (byEmail) return byEmail
  }
  const key = normalizeName(record.nome)
  return (
    existing.find((item) => normalizeName(item.nome) === key) ||
    existing.find(
      (item) => normalizeName([item.nome, item.cognome].filter(Boolean).join(' ')) === key,
    ) ||
    null
  )
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const text = await readFile(resolve(opts.file), 'utf8')
  const { records, errors, shared } = buildRecords(readRows(text))
  const existing = opts.token ? await loadExisting(opts.url, opts.token) : []
  const seen = new Set()
  const report = {
    file: opts.file,
    mode: opts.apply ? (opts.update ? 'apply-update' : 'apply') : 'dry-run',
    rows: records.length + errors.length,
    valid: records.length,
    invalid: errors.length,
    shared_emails: shared,
    created: 0,
    updated: 0,
    skipped: 0,
    without_email: records.filter((record) => !record.email).length,
    errors: errors.map((record) => ({ line: record.line, nome: record.nome, warnings: record.warnings })),
    items: []
  }

  for (const record of records) {
    const key = record.email
      ? `email:${record.email}`
      : `name:${normalizeName(record.nome)}`
    if (seen.has(key)) {
      report.skipped += 1
      report.items.push({ line: record.line, nome: record.nome, status: 'duplicate_in_file' })
      continue
    }
    seen.add(key)

    const match = findExisting(record, existing)
    if (match && !opts.update) {
      report.skipped += 1
      report.items.push({
        line: record.line,
        nome: record.nome,
        status: 'exists',
        remote_id: match.id
      })
      continue
    }

    const payload = {
      nome: record.nome_raw,
      cognome: record.cognome_raw || null,
      email: record.email || null,
      telefono: record.telefono,
      stato: record.stato,
      note: record.note
    }

    if (!opts.apply) {
      report.items.push({ line: record.line, nome: record.nome, status: match ? 'update' : 'create' })
      continue
    }

    if (match) {
      const update = {
        nome: record.nome_raw,
        cognome: record.cognome_raw || null,
        email: record.email || null,
        stato: record.stato,
        note: record.note ?? match.note ?? null
      }
      if (!match.telefono && record.telefono) update.telefono = record.telefono
      await request(opts.url, opts.token, 'PATCH', `/items/volontari/${match.id}`, update)
      report.updated += 1
      report.items.push({ line: record.line, nome: record.nome, status: 'updated', remote_id: match.id })
    } else {
      const created = await request(opts.url, opts.token, 'POST', '/items/volontari', payload)
      report.created += 1
      report.items.push({
        line: record.line,
        nome: record.nome,
        status: 'created',
        remote_id: created.data?.id
      })
    }
  }

  const reportPath = resolve(opts.report)
  await mkdir(dirname(reportPath), { recursive: true })
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 })
  await chmod(reportPath, 0o600)

  console.log(
    `Righe: ${report.rows} | valide: ${report.valid} | errori: ${report.invalid} | senza email: ${report.without_email}`
  )
  console.log(
    `Creati: ${report.created} | aggiornati: ${report.updated} | saltati: ${report.skipped}`
  )
  for (const group of shared) {
    const owner = group.owner ? `${group.owner.nome} (riga ${group.owner.line})` : 'non determinato'
    const masked = `${group.email.slice(0, 3)}***${group.email.slice(group.email.indexOf('@'))}`
    console.log(`Email condivisa ${masked}: titolare ${owner}`)
  }
  console.log(`Report: ${reportPath}`)
  if (!opts.apply) console.log('Dry-run: nessuna scrittura. Usa --apply per importare.')
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
