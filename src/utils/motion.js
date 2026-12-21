const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/**
 * Indica se l'utente ha chiesto di ridurre le animazioni a livello di sistema.
 * Restituisce false in ambienti senza matchMedia (SSR, test Node).
 */
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}

/**
 * Comportamento di scroll coerente con la preferenza di movimento ridotto.
 */
export function scrollBehavior() {
  return prefersReducedMotion() ? 'auto' : 'smooth'
}
