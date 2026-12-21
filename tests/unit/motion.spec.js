// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefersReducedMotion, scrollBehavior } from 'src/utils/motion'

const originalMatchMedia = window.matchMedia

function mockMatchMedia(matches) {
  window.matchMedia = vi.fn().mockReturnValue({ matches })
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
})

describe('preferenza di movimento ridotto', () => {
  it('restituisce true quando il sistema chiede meno animazioni', () => {
    mockMatchMedia(true)
    expect(prefersReducedMotion()).toBe(true)
    expect(scrollBehavior()).toBe('auto')
    expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
  })

  it('usa lo scroll morbido quando non c’è la preferenza', () => {
    mockMatchMedia(false)
    expect(prefersReducedMotion()).toBe(false)
    expect(scrollBehavior()).toBe('smooth')
  })
})
