import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { themeColors } from './theme-colors.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (path) => readFileSync(`${root}${path}`, 'utf8')

const template = read('src/assets/theme/icon.svg')
const maskableTemplate = read('src/assets/theme/icon-maskable.svg')

const fill = (svg) =>
  svg.replaceAll('%PRIMARY%', themeColors.primary).replaceAll('%ON_PRIMARY%', themeColors.onPrimary)

const icon = fill(template)
const maskable = fill(maskableTemplate)

writeFileSync(`${root}public/favicon.svg`, `${icon}\n`)
writeFileSync(`${root}public/pwa-maskable.svg`, `${maskable}\n`)

const browser = await chromium.launch({ headless: true })

async function render(svg, size, out, { opaque = false } = {}) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1
  })
  const background = opaque ? themeColors.primary : 'transparent'
  await page.setContent(
    `<style>html,body{margin:0;padding:0;overflow:hidden;background:${background}}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`
  )
  await page.screenshot({ path: `${root}${out}`, omitBackground: !opaque })
  await page.close()
  console.log(`✓ ${out} (${size}×${size})`)
}

await render(icon, 192, 'public/pwa-192.png')
await render(icon, 512, 'public/pwa-512.png')
await render(icon, 180, 'public/apple-touch-icon.png', { opaque: true })
await render(maskable, 512, 'public/pwa-maskable-512.png', { opaque: true })

await browser.close()
console.log(`Icone generate con primary ${themeColors.primary}.`)
