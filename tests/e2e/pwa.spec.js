import { expect, test } from '@playwright/test'

test.describe('PWA', () => {
  test('espone manifest, icone e collegamento per l’installazione', async ({ page, request }) => {
    const manifestResponse = await request.get('/manifest.webmanifest')
    expect(manifestResponse.ok()).toBeTruthy()
    const contentType = manifestResponse.headers()['content-type'] || ''
    test.skip(
      !contentType.includes('json'),
      'Il manifest è generato solo dalla build: esegui il test contro `vite preview`.'
    )

    const manifest = await manifestResponse.json()
    expect(manifest.name).toBe('Banco di Solidarietà')
    expect(manifest.short_name).toBe('Banco')
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('/')
    expect(manifest.theme_color).toBe('#c24b10')
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(
      expect.arrayContaining(['192x192', '512x512'])
    )

    for (const icon of manifest.icons) {
      const response = await request.get(icon.src)
      expect(response.ok(), `icona ${icon.src} raggiungibile`).toBeTruthy()
      expect(response.headers()['content-type']).toContain('image/png')
    }

    await page.goto('/login')
    const manifestLink = page.locator('link[rel="manifest"]')
    await expect(manifestLink).toHaveAttribute('href', /manifest\.webmanifest$/)
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1)
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      manifest.theme_color
    )

    // Il service worker è ciò che rende l'app installabile e utilizzabile
    // offline per la shell.
    await page.waitForFunction(
      async () => {
        const registration = await navigator.serviceWorker.getRegistration()
        return Boolean(registration?.active)
      },
      null,
      { timeout: 15_000 }
    )
    const scope = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      return registration?.scope || null
    })
    expect(scope).toMatch(/\/$/)
  })
})
