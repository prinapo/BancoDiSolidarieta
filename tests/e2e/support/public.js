import { expect } from '@playwright/test'

/**
 * Email usa-e-getta per i test pubblici: nessun dato reale.
 */
export function uniquePublicEmail(prefix = 'e2e.public') {
  return `${prefix}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.org`
}

export function romeTodayISO() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' })
}

export function addDaysISO(isoDate, days) {
  const date = new Date(`${isoDate}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function monthISOFor(isoDate, offset = 0) {
  const date = new Date(`${isoDate.slice(0, 7)}-15T12:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + offset)
  return date.toISOString().slice(0, 7)
}

export function monthLabelFor(isoDate, offset = 0) {
  const date = new Date(`${isoDate.slice(0, 7)}-15T12:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + offset)
  const label = new Intl.DateTimeFormat('it-IT', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Rome'
  }).format(date)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/**
 * Descrizione dell'elemento con focus e verifica dello stile di focus visibile.
 */
export async function activeFocus(page) {
  return page.evaluate(() => {
    const element = document.activeElement
    if (!element) return null
    const style = getComputedStyle(element)
    const outlineWidth = Number.parseFloat(style.outlineWidth) || 0
    const hasOutline = style.outlineStyle !== 'none' && outlineWidth >= 2
    const hasBoxShadow = Boolean(style.boxShadow) && style.boxShadow !== 'none'
    const labelText = element.labels?.[0]?.textContent?.trim() || ''
    return {
      tag: element.tagName,
      role: element.getAttribute('role'),
      ariaLabel: element.getAttribute('aria-label'),
      name:
        element.getAttribute('aria-label') ||
        labelText ||
        element.textContent?.trim() ||
        '',
      outline: style.outline,
      hasVisibleFocus: hasOutline || hasBoxShadow,
      inDialog: Boolean(element.closest('[role="dialog"]')),
      tagAndClass: `${element.tagName}.${String(element.className || '').slice(0, 60)}`
    }
  })
}

/**
 * Nessun elemento visibile deve sporgere oltre il viewport orizzontale.
 */
export async function expectNoHorizontalOverflow(page, message) {
  const result = await page.evaluate(() => {
    const doc = document.documentElement
    const viewportWidth = window.innerWidth
    const offenders = []
    for (const element of document.querySelectorAll('body *')) {
      if (
        typeof element.checkVisibility === 'function' &&
        !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      ) {
        continue
      }
      const rect = element.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) continue
      if (rect.left < -1 || rect.right > viewportWidth + 1) {
        offenders.push({
          tag: element.tagName,
          className: String(element.className || '').slice(0, 80),
          left: Math.round(rect.left),
          right: Math.round(rect.right)
        })
      }
    }
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      offenders: offenders.slice(0, 10)
    }
  })

  expect(
    result.scrollWidth,
    `${message || 'scroll orizzontale'}: documento ${result.scrollWidth}px > viewport ${result.clientWidth}px`
  ).toBeLessThanOrEqual(result.clientWidth + 1)
  expect(
    result.offenders,
    `${message || 'elementi oltre il viewport orizzontale'}`
  ).toEqual([])
}

/**
 * Nessun testo visibile deve essere tagliato dal contenitore.
 */
export async function expectNoClippedText(page, message) {
  const clipped = await page.evaluate(() => {
    const selector = [
      'h1',
      'h2',
      'h3',
      'p',
      'dt',
      'dd',
      'button',
      'a',
      'label',
      '.public-meta',
      '.public-body',
      '.public-large',
      '.slot-time',
      '.month-label'
    ].join(',')

    const offenders = []
    for (const element of document.querySelectorAll(selector)) {
      if (
        typeof element.checkVisibility === 'function' &&
        !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      ) {
        continue
      }
      const rect = element.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) continue
      const style = getComputedStyle(element)
      const clipsHorizontally = ['hidden', 'clip'].includes(style.overflowX)
      if (clipsHorizontally && element.scrollWidth > element.clientWidth + 1) {
        offenders.push({
          tag: element.tagName,
          className: String(element.className || '').slice(0, 80),
          text: String(element.textContent || '').trim().slice(0, 60),
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth
        })
      }
    }
    return offenders.slice(0, 10)
  })

  expect(clipped, message || 'testi tagliati dal contenitore').toEqual([])
}

export async function expectNoLayoutOverflow(page, message) {
  await expectNoHorizontalOverflow(page, message)
  await expectNoClippedText(page, message)
}
