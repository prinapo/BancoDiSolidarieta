/**
 * deploy-init.mjs — prima volta: salva la build corrente come v0-legacy.
 *
 * Uso:
 *   node scripts/deploy-init.mjs --env development
 *   node scripts/deploy-init.mjs --env production
 *
 * Non modifica la root del sito: scarica la build corrente e la carica in
 * releases/v0-legacy/ come backup.
 */

import ftp from 'basic-ftp'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const ENV_FILE = resolve(ROOT, '.env.ftp')

function parseEnvFile(file) {
  if (!existsSync(file)) return {}
  const vars = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const index = trimmed.indexOf('=')
    if (index === -1) continue
    vars[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim()
  }
  return vars
}

const envVars = parseEnvFile(ENV_FILE)
const argIndex = process.argv.indexOf('--env')
const environment = (argIndex !== -1 ? process.argv[argIndex + 1] : envVars.DEPLOY_ENV || 'development').toLowerCase()
if (!['development', 'production'].includes(environment)) {
  console.error('❌ Ambiente non valido. Usa development o production.')
  process.exit(1)
}

const prefix = environment === 'development' ? 'FTP_DEV_' : 'FTP_PROD_'
const pick = (key) => envVars[`${prefix}${key}`] || process.env[`${prefix}${key}`] || envVars[`FTP_${key}`] || process.env[`FTP_${key}`]
const config = {
  host: pick('HOST'),
  port: Number(pick('PORT') || 21),
  user: pick('USER'),
  password: pick('PASSWORD'),
  remoteDir: pick('REMOTE_DIR') || '/public_html'
}

if (!config.host || !config.user || !config.password) {
  console.error(`❌ Configurazione FTP incompleta per ${environment}.`)
  process.exit(1)
}

const cacheDir = resolve(ROOT, '.deploy-cache', environment, 'v0-legacy')
if (!existsSync(cacheDir)) mkdirSync(cacheDir, { recursive: true })

const client = new ftp.Client(30000)
client.ftp.verbose = true

try {
  console.log(`\n🚀 deploy-init ${environment} → ${config.host}`)
  await client.access({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    secure: 'explicit',
    secureOptions: { rejectUnauthorized: false }
  })

  console.log('⬇️  Download build corrente...')
  await client.downloadToDir(cacheDir, config.remoteDir)

  console.log('📂 Creazione releases/v0-legacy/...')
  await client.ensureDir(`${config.remoteDir}/releases/v0-legacy`)

  console.log('⬆️  Upload backup v0-legacy...')
  await client.uploadFromDir(cacheDir, `${config.remoteDir}/releases/v0-legacy`)

  const stateDir = resolve(ROOT, '.deploy-cache', environment)
  if (!existsSync(stateDir)) mkdirSync(stateDir, { recursive: true })
  writeFileSync(resolve(stateDir, 'last-version'), 'v0-legacy')
  writeFileSync(
    resolve(stateDir, 'versions.json'),
    JSON.stringify({ releases: ['v0-legacy'], current: 'v0-legacy' }, null, 2)
  )

  console.log('\n✅ deploy-init completato. La root non è stata modificata.')
} catch (error) {
  console.error(`\n❌ deploy-init fallito: ${error.message}`)
  process.exit(1)
} finally {
  client.close()
}
