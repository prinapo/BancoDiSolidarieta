import { describe, expect, it } from 'vitest'
import {
  contrastForTokens,
  parseBlockTokens,
  readAppCss,
  resolveColor
} from './support/contrast.js'

// Combinazioni di token effettivamente usate nel flusso pubblico /prenota.
// La checklist compilata con gli esiti è in docs/testing.md (E9-06).
const appCss = readAppCss()
const lightTokens = parseBlockTokens(appCss, ':root,\\s*body\\.body--light')
const darkTokens = parseBlockTokens(appCss, 'body\\.body--dark')

const TEXT_PAIRS = [
  ['banco-ink', 'banco-surface', 'testo su card, dialoghi e slot'],
  ['banco-ink', 'banco-background', 'testo sulla pagina'],
  ['banco-ink', 'banco-surface-alt', 'testo su giorni fuori mese/passati'],
  ['banco-ink', 'banco-primary-soft', 'valori del riepilogo su fondo primario tenue'],
  ['banco-ink', 'banco-negative-soft', 'valori del riepilogo di annullamento'],
  ['banco-ink', 'banco-accent-soft', 'testo dello slot "la tua prenotazione"'],
  ['banco-muted', 'banco-surface', 'meta, intestazioni calendario e stati vuoti'],
  ['banco-muted', 'banco-background', 'footer pubblico'],
  ['banco-muted', 'banco-surface-alt', 'slot non disponibili e numeri giorni passati'],
  ['banco-muted', 'banco-primary-soft', 'etichette del riepilogo su fondo primario tenue'],
  ['banco-muted', 'banco-negative-soft', 'etichette del riepilogo di annullamento'],
  ['banco-primary-strong', 'banco-surface', 'titoli sezione, icone e navigazione calendario'],
  ['banco-primary-strong', 'banco-primary-soft', 'testo primario su fondo tenue/hover'],
  ['banco-primary-strong', 'banco-background', 'testo primario su sfondo pagina'],
  ['banco-on-primary', 'banco-primary', 'giorno selezionato e bottoni primari'],
  ['banco-on-primary', 'banco-negative', 'bottone "Annulla prenotazione"'],
  ['banco-on-hero', 'banco-hero-from', 'testo hero sul gradiente (estremo chiaro)'],
  ['banco-on-hero', 'banco-hero-to', 'testo hero sul gradiente (estremo scuro)'],
  ['banco-positive', 'banco-positive-soft', 'banner successo e badge "Attiva"'],
  ['banco-negative', 'banco-negative-soft', 'banner errore e riepilogo annullamento'],
  ['banco-warning-ink', 'banco-warning-soft', 'banner avviso riprenotazione'],
  ['banco-warning-ink', 'banco-surface', 'stato inline "Email non ancora registrata"'],
  ['banco-info', 'banco-info-soft', 'banner informativo demo']
]

const UI_PAIRS = [
  ['banco-primary', 'banco-surface', 'focus ring, bordo giorno hover, legenda slot liberi'],
  ['banco-primary', 'banco-background', 'indicatori primari su sfondo pagina'],
  ['banco-accent', 'banco-surface', 'giorno di oggi, icona check prenotazione, legenda eventi'],
  ['banco-accent', 'banco-background', 'accento su sfondo pagina'],
  ['banco-accent', 'banco-accent-soft', 'icona check dello slot prenotato'],
  ['banco-on-primary', 'banco-primary', 'stato selezionato del calendario e bottoni primari'],
  ['banco-positive', 'banco-positive-soft', 'icona del banner successo e del badge'],
  ['banco-negative', 'banco-negative-soft', 'icona del banner errore'],
  ['banco-warning-ink', 'banco-warning-soft', 'icona del banner avviso']
]

// Bordo dei controlli interattivi (WCAG 1.4.11): celle calendario, bottoni
// slot e legenda slot non disponibili.
const INTERACTIVE_BORDER_PAIRS = [
  ['banco-border-interactive', 'banco-surface', 'bordo celle calendario e bottoni slot'],
  ['banco-border-interactive', 'banco-background', 'bordo di controllo su sfondo pagina'],
  ['banco-border-interactive', 'banco-surface-alt', 'bordo legenda slot non disponibili']
]

describe.each([
  ['chiaro', lightTokens],
  ['scuro', darkTokens]
])('contrasto delle combinazioni usate nel pilota pubblico — tema %s', (_theme, tokens) => {
  it('definisce tutti i token usati nel pilota', () => {
    for (const [foreground, background] of [
      ...TEXT_PAIRS,
      ...UI_PAIRS,
      ...INTERACTIVE_BORDER_PAIRS
    ]) {
      expect(resolveColor(tokens, foreground), `--${foreground}`).toBeTruthy()
      expect(resolveColor(tokens, background), `--${background}`).toBeTruthy()
    }
  })

  it('garantisce almeno 4.5:1 per il testo', () => {
    for (const [foreground, background, usage] of TEXT_PAIRS) {
      const ratio = contrastForTokens(tokens, foreground, background)
      expect(
        ratio,
        `${foreground} su ${background} (${usage}): ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('garantisce almeno 3:1 per icone, stati e indicatori UI', () => {
    for (const [foreground, background, usage] of UI_PAIRS) {
      const ratio = contrastForTokens(tokens, foreground, background)
      expect(
        ratio,
        `${foreground} su ${background} (${usage}): ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(3)
    }
  })

  it('garantisce almeno 3:1 per il bordo dei controlli interattivi', () => {
    for (const [foreground, background, usage] of INTERACTIVE_BORDER_PAIRS) {
      const ratio = contrastForTokens(tokens, foreground, background)
      expect(
        ratio,
        `${foreground} su ${background} (${usage}): ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('valori chiave del pilota pubblico', () => {
  it('mantiene i rapporti documentati per testo e azione primaria', () => {
    const lightPrimaryOnSurface = contrastForTokens(lightTokens, 'banco-primary-strong', 'banco-surface')
    const lightOnPrimary = contrastForTokens(lightTokens, 'banco-on-primary', 'banco-primary')
    const darkInkOnSurface = contrastForTokens(darkTokens, 'banco-ink', 'banco-surface')
    const darkPrimaryStrongOnSoft = contrastForTokens(
      darkTokens,
      'banco-primary-strong',
      'banco-primary-soft'
    )

    expect(lightPrimaryOnSurface).toBeCloseTo(6.58, 1)
    expect(lightOnPrimary).toBeCloseTo(4.87, 1)
    expect(darkInkOnSurface).toBeCloseTo(14.14, 1)
    expect(darkPrimaryStrongOnSoft).toBeCloseTo(8.36, 1)
  })
})
