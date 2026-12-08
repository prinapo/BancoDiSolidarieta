#!/usr/bin/env node
/**
 * Rimuove le prenotazioni "fantasma" create dalle consegne senza prenotazione
 * annullate prima della correzione di `POST /staff/checkin/undo`.
 *
 * Una prenotazione fantasma ha tutte queste caratteristiche:
 * - canale `staff` ed email_inserita `walk-in` (creata da `/staff/walkin`);
 * - stato `attiva` (l'annullamento la rimetteva in attesa);
 * - nessuna consegna collegata (la consegna era già stata eliminata).
 *
 * Default dry-run. Con `--apply` elimina i record.
 *
 * Uso:
 *   DIRECTUS_TOKEN=... node scripts/fix-walkin-fantasma.mjs
 *   DIRECTUS_TOKEN=... node scripts/fix-walkin-fantasma.mjs --apply
 */
const url = (process.env.DIRECTUS_URL || 'http://127.0.0.1:8057').replace(/\/$/, '')
const token = process.env.DIRECTUS_TOKEN || ''
const apply = process.argv.includes('--apply')

if (!token) {
  console.error('DIRECTUS_TOKEN obbligatorio.')
  process.exit(1)
}

async function request(method, path, body) {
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

async function main() {
  const bookings = await request(
    'GET',
    '/items/prenotazioni?limit=-1&fields=id,data,stato,canale,email_inserita,note&filter[canale][_eq]=staff'
  )
  const consegne = await request('GET', '/items/consegne?limit=-1&fields=id,prenotazione')

  const withDelivery = new Set(
    consegne.data.map((item) => item.prenotazione).filter(Boolean)
  )
  const ghosts = bookings.data.filter(
    (item) =>
      item.email_inserita === 'walk-in' &&
      item.stato === 'attiva' &&
      !withDelivery.has(item.id)
  )

  console.log(`Prenotazioni staff: ${bookings.data.length}`)
  console.log(`Fantasma trovate: ${ghosts.length}`)
  for (const item of ghosts) {
    console.log(`  ${item.id} ${item.data} ${item.note || ''}`.trim())
  }

  if (!apply) {
    console.log('Dry-run: nessuna scrittura. Usa --apply per eliminarle.')
    return
  }

  for (const item of ghosts) {
    await request('DELETE', `/items/prenotazioni/${item.id}`)
    console.log(`  eliminata ${item.id}`)
  }
  console.log(`Eliminate: ${ghosts.length}`)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
