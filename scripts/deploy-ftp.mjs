/**
 * deploy-ftp.mjs — deploy della SPA via FTP.
 *
 * Uso:
 *   npm run release:dev
 *   npm run release:prod
 *   node scripts/deploy-ftp.mjs --env development
 *   node scripts/deploy-ftp.mjs --env production --yes
 *
 * Carica `dist/spa` in root (sito live) e in `releases/v<versione>/` (backup).
 * Le release precedenti non vengono cancellate.
 */

import ftp from 'basic-ftp'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isatty } from 'node:tty'
import { createInterface } from 'node:readline'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const ENV_FILE = resolve(ROOT, '.env.ftp')
const BUILD_DIR = resolve(ROOT, 'dist', 'spa')

function parseEnvFile(file) {
  if (!existsSync(file)) return {}
  const vars = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const index = trimmed.indexOf('=')
    if (index === -1) continue
    const key = trimmed.slice(0, index).trim()
    let value = trimmed.slice(index + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    vars[key] = value
  }
  return vars
}

const envVars = parseEnvFile(ENV_FILE)
const argIndex = process.argv.indexOf('--env')
const cliEnv = argIndex !== -1 ? process.argv[argIndex + 1] : null
const environment = (cliEnv || envVars.DEPLOY_ENV || 'development').toLowerCase()

if (!['development', 'production'].includes(environment)) {
  console.error('❌ Ambiente non valido. Usa development o production.')
  process.exit(1)
}

const prefix = environment === 'development' ? 'FTP_DEV_' : 'FTP_PROD_'
const pick = (key) =>
  envVars[`${prefix}${key}`] || process.env[`${prefix}${key}`] || envVars[`FTP_${key}`] || process.env[`FTP_${key}`]

const config = {
  host: pick('HOST'),
  port: Number(pick('PORT') || 21),
  user: pick('USER'),
  password: pick('PASSWORD'),
  remoteDir: pick('REMOTE_DIR') || '/public_html'
}

const missing = []
if (!config.host) missing.push(`${prefix}HOST`)
if (!config.user) missing.push(`${prefix}USER`)
if (!config.password) missing.push(`${prefix}PASSWORD`)
if (missing.length) {
  console.error(`❌ Configurazione FTP incompleta per ${environment}. Mancano: ${missing.join(', ')}`)
  console.error('   Copia .env.ftp.example in .env.ftp e compila i valori.')
  process.exit(1)
}

if (environment === 'production' && !process.argv.includes('--yes')) {
  console.error('❌ Deploy di produzione bloccato: aggiungi --yes dopo aver verificato build e backup.')
  process.exit(1)
}

const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'))
const version = pkg.version
const releaseDir = `releases/v${version}`

try {
  const tagCommit = execSync(`git rev-list -n 1 'v${version}' 2>/dev/null || true`, {
    encoding: 'utf8',
    cwd: ROOT
  }).trim()
  const headCommit = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: ROOT }).trim()
  if (tagCommit && tagCommit !== headCommit) {
    console.error(`❌ Il tag v${version} esiste già su un commit diverso. Bumpa la versione.`)
    process.exit(1)
  }
} catch {
  // git non disponibile: il controllo non è bloccante
}

const isRemoteDeploy = process.argv.includes('--yes')
if (!isatty(process.stdin.fd) && !isRemoteDeploy) {
  console.error('❌ Deploy annullato: esegui da terminale interattivo oppure usa --yes.')
  process.exit(1)
}

let answer = 'y'
if (!isRemoteDeploy) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  answer = await new Promise((resolveAnswer) =>
    rl.question(`⚠️  Deploy ${environment} v${version} su ${config.host}? (y/N) `, resolveAnswer)
  )
  rl.close()
}
if (String(answer).toLowerCase() !== 'y') {
  console.log('❌ Deploy annullato.')
  process.exit(0)
}

if (!existsSync(BUILD_DIR)) {
  console.error(`❌ Build non trovata: ${BUILD_DIR}`)
  console.error('   Esegui prima: npm run build:dev oppure npm run build:prod')
  process.exit(1)
}

console.log(`\n🚀 Deploy ${environment} v${version}`)
console.log(`   Server: ${config.host}:${config.port}`)
console.log(`   Remoto: ${config.remoteDir}/ + ${config.remoteDir}/${releaseDir}/`)
console.log(`   Locale: ${BUILD_DIR}`)

const client = new ftp.Client(30000)
client.ftp.verbose = true

try {
  await client.access({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    secure: 'explicit',
    secureOptions: { rejectUnauthorized: false }
  })

  console.log('⬆️  Upload della build in root...')
  await client.uploadFromDir(BUILD_DIR, config.remoteDir)

  console.log(`📂 Creazione ${releaseDir}/...`)
  await client.ensureDir(`${config.remoteDir}/${releaseDir}`)

  console.log(`⬆️  Upload della build in ${releaseDir}/...`)
  await client.uploadFromDir(BUILD_DIR, `${config.remoteDir}/${releaseDir}`)

  const stateDir = resolve(ROOT, '.deploy-cache', environment)
  if (!existsSync(stateDir)) mkdirSync(stateDir, { recursive: true })
  writeFileSync(resolve(stateDir, 'last-version'), `v${version}`)

  console.log(`\n✅ Deploy ${environment} completato.`)
  console.log(`   Live: ${config.remoteDir}/`)
  console.log(`   Backup: ${config.remoteDir}/${releaseDir}/`)
  console.log(`   Rollback: node scripts/rollback.mjs --env ${environment} v${version}`)
} catch (error) {
  console.error(`\n❌ Deploy fallito: ${error.message}`)
  process.exit(1)
} finally {
  client.close()
}
