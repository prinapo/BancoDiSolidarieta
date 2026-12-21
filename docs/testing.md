# Testing

## Livelli

- Unit: funzioni pure, validazioni, calcolo slot, stato prenotazione.
- Integration: endpoint `banco-api` con Directus/Postgres di test.
- E2E: Playwright su desktop e mobile.
- Security: permessi, link pubblico, rate limit, file.
- Migration: import Excel con dry-run.

## Scenari critici

1. Prenotazione pubblica con email censita.
2. Email non censita → volontario `da_verificare` + notifica admin.
3. Prenotazione fuori orario → blocco.
4. Prenotazione oltre 10 giorni → invisibile/bloccata.
5. Slot pieno (3) → quarto bloccato con suggerimento.
6. Riprenotazione → vecchia annullata, nuova attiva.
7. Prenotazione a 4 minuti → bloccata; a 6 minuti → accettata.
8. Check-in distribuzione.
9. Doppio check-in → idempotenza.
10. Permessi ruoli.
11. Registrazione passkey, login con impronta e rimozione dispositivo
    (`tests/e2e/passkeys.spec.js`).
12. Manifest, icone e service worker della PWA (`tests/e2e/pwa.spec.js`).

## Accessibilità e regressione del pilota pubblico (E9-06)

Il flusso `/prenota` è coperto da `tests/e2e/public-booking.spec.js` con test
automatici per:

- viewport desktop 1280×900 e mobile 360×800, tema chiaro e scuro (preferenza
  esplicita in `banco_theme` con `color-scheme` di sistema opposto, più verifica
  di `prefers-color-scheme` e persistenza al reload);
- navigazione completa da tastiera: ordine di tabulazione, focus visibile,
  navigazione mesi, email, slot, dialoghi di conferma/annullamento, Esc;
- zoom 200% su desktop (layout equivalente a 640px CSS) e testo al 200% su
  mobile 360px, senza scroll orizzontale né contenuti tagliati;
- `prefers-reduced-motion: reduce`: durate animazioni/transizioni ridotte e
  scroll `auto`;
- ruoli `role="status"`/`role="alert"` (banner demo, errore caricamento con
  `Riprova`, esiti di prenotazione/annullamento) e nomi accessibili dei
  controlli;
- eventi: il test E2E crea una fixture temporanea `Scarico camion` tramite API
  staff (solo dati finti) se le credenziali staff sono disponibili e la elimina
  in `afterEach`; il dataset demo locale può non avere eventi nel mese corrente.
  Senza credenziali staff resta il controllo sul solo dataset demo.

Comando locale (solo dati finti, mai produzione):

```bash
E2E_BASE_URL=http://localhost:9030 npx playwright test --config=playwright.config.js tests/e2e/public-booking.spec.js
npm run test -- tests/unit/publicContrast.spec.js tests/unit/theme.spec.js
```

### Checklist contrasto del pilota pubblico

Valori da `src/css/app.scss` (fonte unica, `docs/DESIGN.md` §2); rapporto
calcolato secondo WCAG 2.x. Esito: **OK** = ≥ soglia, **KO** = sotto soglia.
Il test unit `tests/unit/publicContrast.spec.js` verifica in automatico tutte le
combinazioni OK in entrambi i temi.

| Combinazione (testo/UI su fondo) | Uso nel pilota | Chiaro | Scuro | Soglia | Esito |
|---|---|---:|---:|---:|---|
| `ink` su `surface` | testo card, dialoghi, slot | 7.86 | 14.14 | 4.5 | OK |
| `ink` su `background` | testo pagina | 6.84 | 15.70 | 4.5 | OK |
| `ink` su `surface-alt` | giorni fuori mese/passati | 7.20 | 12.64 | 4.5 | OK |
| `ink` su `primary-soft` | valori riepilogo | 6.34 | 12.89 | 4.5 | OK |
| `ink` su `negative-soft` | valori riepilogo annullamento | 6.09 | 13.15 | 4.5 | OK |
| `ink` su `accent-soft` | slot “la tua prenotazione” | 6.65 | 11.98 | 4.5 | OK |
| `muted` su `surface` | meta, intestazioni calendario | 6.10 | 7.81 | 4.5 | OK |
| `muted` su `background` | footer pubblico | 5.31 | 8.68 | 4.5 | OK |
| `muted` su `surface-alt` | slot non disponibili | 5.59 | 6.98 | 4.5 | OK |
| `muted` su `primary-soft` | etichette riepilogo | 4.92 | 7.12 | 4.5 | OK |
| `muted` su `negative-soft` | etichette riepilogo annullamento | 4.72 | 7.26 | 4.5 | OK |
| `primary-strong` su `surface` | titoli sezione, icone | 6.58 | 9.17 | 4.5 | OK |
| `primary-strong` su `primary-soft` | banner tenue / hover slot | 5.31 | 8.36 | 4.5 | OK |
| `primary-strong` su `background` | testo primario su pagina | 5.73 | 10.18 | 4.5 | OK |
| `on-primary` su `primary` | giorno selezionato, bottoni primari | 4.87 | 7.42 | 4.5 | OK |
| `on-primary` su `negative` | bottone annulla prenotazione | 7.10 | 9.20 | 4.5 | OK |
| `on-hero` su `hero-from` | testo hero (estremo chiaro) | 4.87 | 8.12 | 4.5 | OK |
| `on-hero` su `hero-to` | testo hero (estremo scuro) | 6.58 | 13.81 | 4.5 | OK |
| `positive` su `positive-soft` | banner successo, badge Attiva | 5.16 | 7.46 | 4.5 | OK |
| `negative` su `negative-soft` | banner errore | 5.49 | 7.39 | 4.5 | OK |
| `warning-ink` su `warning-soft` | banner avviso riprenotazione | 5.00 | 9.41 | 4.5 | OK |
| `warning-ink` su `surface` | stato email non registrata | 5.93 | 11.18 | 4.5 | OK |
| `info` su `info-soft` | banner informativo demo | 4.75 | 7.49 | 4.5 | OK |
| `primary` su `surface` | focus ring, bordi hover, legenda | 4.87 | 6.41 | 3.0 | OK |
| `primary` su `background` | indicatori primari su pagina | 4.24 | 7.11 | 3.0 | OK |
| `accent` su `surface` | oggi, check prenotazione, eventi | 7.86 | 7.38 | 3.0 | OK |
| `accent` su `background` | accento su sfondo pagina | 6.84 | 8.19 | 3.0 | OK |
| `accent` su `accent-soft` | icona check slot prenotato | 6.65 | 6.25 | 3.0 | OK |
| `border` su `surface` | bordo celle giorno e bottoni slot | 1.36 | 1.53 | 3.0 | KO (vedi nota) |
| `border` su `background` | separatori su sfondo pagina | 1.19 | 1.70 | 3.0 | KO (vedi nota) |
| `border` su `surface-alt` | legenda slot non disponibili | 1.25 | 1.37 | 3.0 | KO (vedi nota) |

Nota: `--banco-primary` su `--banco-background` (4.24:1) non va usato per testo
piccolo, come già indicato in `DESIGN.md` §2; nel pilota è usato solo per
elementi UI (soglia 3:1).

**Difetto aperto (segnalato al PM, non corretto in E9-06):** i bordi
interattivi di celle calendario e bottoni slot usano `--banco-border` con
rapporto 1.19–1.36:1 (chiaro) e 1.37–1.70:1 (scuro), sotto la soglia WCAG
1.4.11 di 3:1 per i confini dei componenti interattivi. Impatto: basso/medio;
il testo e lo stato selezionato restano leggibili, ma il perimetro cliccabile è
poco contrastato. Correzione proposta (task frontend, fuori scope QA): usare
per i bordi interattivi un token con contrasto ≥3:1 (es. `--banco-primary` o
`--banco-accent`/nuovo token derivato) verificandolo in chiaro e scuro.

**Osservazione minore (da valutare con frontend):** con un dialogo aperto,
premendo Tab sull'ultima azione (`Conferma prenotazione` / `Annulla
prenotazione`) il focus passa per un passo a `document.body` (nessun
indicatore visibile) e al Tab successivo rientra nella prima azione del
dialogo. Non fuoriesce mai verso i controlli sottostanti; impatto basso,
comportamento di Quasar QDialog.

## Passkey e PWA

Dettagli e comandi in [`docs/passkeys.md`](./passkeys.md). In sintesi:

```bash
E2E_BASE_URL=http://localhost:9030 npx playwright test tests/e2e/passkeys.spec.js
npm run build:dev && npx vite preview --port 9031
E2E_BASE_URL=http://127.0.0.1:9031 npx playwright test tests/e2e/pwa.spec.js
```

## Comandi

```bash
npm run test
npm run test:e2e
npm run build
```
