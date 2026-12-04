/**
 * rollback.mjs — torna a una release precedente via FTP.
 *
 * Uso:
 *   node scripts/rollback.mjs --env development v0-legacy
 *   node scripts/rollback.mjs --env production v0.1.0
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
const args = process.argv.slice(2)
const envIndex = args.indexOf('--env')
const environment = (envIndex !== -1 ? args[envIndex + 1] : envVars.DEPLOY_ENV || 'development').toLowerCase()
const target = args.find((arg, index) => {
  if (arg === '--env') return false
  if (index > 0 && args[index - 1] === '--env') return false
  return !arg.startsWith('--')
})

if (!['development', 'production'].includes(environment)) {
  console.error('❌ Ambiente non valido. Usa development o production.')
  process.exit(1)
}
if (!target) {
  console.error('❌ Specifica la release target, es: v0-legacy')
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

const releaseDir = `releases/${target}`
const cacheDir = resolve(ROOT, '.deploy-cache', environment, `rollback-${target}`)
if (!existsSync(cacheDir)) mkdirSync(cacheDir, { recursive: true })

const client = new ftp.Client(30000)
client.ftp.verbose = true

try {
  console.log(`\n🔄 Rollback ${environment} → ${target}`)
  await client.access({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    secure: 'explicit',
    secureOptions: { rejectUnauthorized: false }
  })

  try {
    await client.ensureDir(`${config.remoteDir}/${releaseDir}`)
  } catch {
    console.error(`❌ Release ${target} non trovata in ${config.remoteDir}/${releaseDir}/`)
    process.exit(1)
  }

  console.log(`⬇️  Download ${releaseDir}/...`)
  await client.downloadToDir(cacheDir, `${config.remoteDir}/${releaseDir}`)

  console.log('⬆️  Upload in root...')
  await client.uploadFromDir(cacheDir, config.remoteDir)

  const stateDir = resolve(ROOT, '.deploy-cache', environment)
  if (!existsSync(stateDir)) mkdirSync(stateDir, { recursive: true })
  writeFileSync(resolve(stateDir, 'last-version'), target)

  console.log(`\n✅ Rollback a ${target} completato.`)
} catch (error) {
  console.error(`\n❌ Rollback fallito: ${error.message}`)
  process.exit(1)
} finally {
  client.close()
}
