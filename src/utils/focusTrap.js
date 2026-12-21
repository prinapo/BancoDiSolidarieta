const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',')

function isVisible(element) {
  if (element.hidden || element.getAttribute('aria-hidden') === 'true') return false
  if (element.closest('[inert]')) return false
  const style = getComputedStyle(element)
  return style.display !== 'none' && style.visibility !== 'hidden'
}

export function getFocusableElements(container) {
  if (!container?.querySelectorAll) return []
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (element) => isVisible(element) && element.tabIndex >= 0
  )
}

function focusElement(element) {
  element?.focus?.({ preventScroll: true })
}

/**
 * Tiene il focus da tastiera dentro il dialogo: Tab sull'ultimo controllo
 * rientra dal primo e Shift+Tab dal primo va all'ultimo, senza passare da body.
 * Va usata come listener `keydown` sull'elemento che contiene il dialogo.
 */
export function trapTabKey(event) {
  if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return

  const container = event.currentTarget
  if (!container?.contains) return

  const focusables = getFocusableElements(container)
  if (!focusables.length) {
    event.preventDefault()
    focusElement(container.querySelector('[tabindex="-1"]'))
    return
  }

  const active = container.ownerDocument?.activeElement || document.activeElement
  const index = focusables.indexOf(active)

  if (index === -1) {
    event.preventDefault()
    focusElement(event.shiftKey ? focusables.at(-1) : focusables[0])
    return
  }

  if (event.shiftKey && index === 0) {
    event.preventDefault()
    focusElement(focusables.at(-1))
    return
  }

  if (!event.shiftKey && index === focusables.length - 1) {
    event.preventDefault()
    focusElement(focusables[0])
  }
}
