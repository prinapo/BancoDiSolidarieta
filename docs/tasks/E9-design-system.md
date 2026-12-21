# Epic E9 — Design system "caldo e rigoroso" (solo `banco`)

**Data:** 2026-12-21
**Stato epic:** completato (PR #33–#47)
**Direzione approvata dall'umano:** caldo e rigoroso (palette calda + griglia e gerarchia rigorose); solo `banco`; tema chiaro + scuro; font **Manrope** self-hosted; flusso pilota **prenotazione pubblica**.
**Documenti di riferimento:** [`docs/DESIGN.md`](../DESIGN.md), [`docs/design-references.md`](../design-references.md).

## Avanzamento

| ID | Task | Agente | Dipende da | Stato |
|---|---|---|---|---|
| E9-01 | DESIGN.md, board riferimenti, task packet | project-manager | — | Fatto (in PR) |
| E9-02 | Manrope self-hosted + token chiaro/scuro | frontend-quasar | E9-01 | Fatto (PR #34) |
| E9-03 | Tema scuro con selettore Sistema/Chiaro/Scuro | frontend-quasar | E9-02 | Fatto (PR #36) |
| E9-04 | Allineamento componenti condivisi | frontend-quasar | E9-02, E9-03 | Fatto (PR #38) |
| E9-05 | Pilota flusso pubblico `/prenota` | frontend-quasar | E9-02, E9-03, E9-04 | Fatto (PR #40) |
| E9-06 | QA accessibilità e regressione pilota | qa-engineer | E9-05 | Fatto (PR #42) |
| E9-08 | Fix accessibilità pilota: bordi interattivi e focus dialogo | frontend-quasar | E9-06 | Fatto (PR #44) |
| E9-07 | Documentazione e allineamento regole | architect | E9-08 | Fatto (PR #46) |

Ordine di esecuzione: E9-02 → E9-03 → E9-04 → E9-05 → E9-06 → E9-08 → E9-07.
Una PR per task, branch `feat/e9-0x-slug` o `docs/e9-0x-slug`.

## Note emerse dall'implementazione

- **E9-02** (PR #34): Manrope Variable subset latino in `public/fonts/manrope-latin-variable.woff2` (24 KB) con `OFL.txt`; precache PWA coperto dai `globPatterns` esistenti (`woff2`), `vite.config.js` invariato; `theme-colors.mjs` continua a leggere il tema chiaro.
- **E9-03** (PR #36): tema da `banco_theme` (`system`/`light`/`dark`), bootstrap inline in `index.html`, store `src/stores/theme.js`, utility `src/utils/themePreference.js`, `theme-colors.mjs` legge anche `themeColorsDark`; `ImpostazioniPage.vue` corretto a `--banco-primary-strong`.
- **E9-04** (PR #38): allineati `PageHeader`, `EntityCard`, `StatCard`, `StatusBadge` (icona per ogni stato in `src/utils/staff.js`), `EmptyState`; classi condivise in `app.scss` per banner, focus ring, target 44px, safe-area e reduced motion; `vitest.config.js` abilita il plugin Vue per i test SFC; nuovo `tests/unit/shared-components.spec.js`. `EntityCard` dense mantiene padding 12/16px (lista distribuzione).
- **E9-05** (PR #40): pilota pubblico allineato a `DESIGN.md` (container 560px, celle calendario ≥44px, slot ≥56px, selezione con icona/forma, dialoghi full-screen su xs con footer sticky e safe-area, `role=status`/`alert`, tastiera ed `Esc`, `prefers-reduced-motion` via `src/utils/motion.js`); corrette `--banco-bg` e palette; nuovi test `publicComponents.spec.js`, `motion.spec.js`, E2E esteso a desktop e mobile 360px.
- **E9-06** (PR #42): E2E del flusso pubblico esteso a desktop 1280 e mobile 360, tema chiaro e scuro, tastiera, zoom 200%, reduced motion, ruoli status/alert; fixture temporanea con cleanup per il test evento; nuovo test `tests/unit/publicContrast.spec.js`; checklist contrasto in `docs/testing.md`. Difetti aperti → **E9-08**.
- **E9-07** (PR #46): `AGENTS.md` cita `DESIGN.md` tra i documenti da leggere e tra le regole UI; `docs/coding-standards.md` rimanda a `DESIGN.md`; `docs/architecture.md` aggiorna "Tema e colori" (token chiaro/scuro, `banco_theme`, bootstrap inline, `theme-*` store, `themeColorsDark`, Manrope self-hosted); `CHANGELOG.md` aggiornato con l'epic E9.
- **E9-08** (PR #44): nuovo token `--banco-border-interactive` (#6b838c chiaro, #6d8a94 scuro, ≥3:1 su surface/background/surface-alt), applicato a calendario e slot; utility `src/utils/focusTrap.js` per confinare il Tab nei dialoghi pubblico; test unit `focusTrap.spec.js`, contrasto ed E2E aggiornati; `docs/DESIGN.md` e `docs/testing.md` aggiornati. Difetti E9-06 chiusi.
- **Per E9-06**: il dataset demo locale non aveva eventi "Scarico camion" nel mese corrente: risolto con fixture temporanea via API staff (solo se ci sono credenziali staff, altrimenti resta il dataset demo). Toast di conferma Quasar può sovrapporsi al dialogo se si apre subito uno slot (comportamento preesistente).

## Rischi

| ID | Rischio | Prob. | Impatto | Mitigazione |
|---|---|---|---|---|
| R1 | Font non disponibile offline o flash di testo non formattato | Media | Basso | `font-display: swap`, preload, subset latino, verifica precache PWA in E9-02 |
| R2 | Il tema scuro rompe pagine non previste (calendario, colori evento personalizzati) | Media | Medio | E9-03 verifica tutte le pagine; colori evento solo come accento; nessun dato modificato |
| R3 | Regressioni visive nelle pagine staff fuori dal pilota | Media | Medio | E9-02 mantiene invariati i valori del tema chiaro; E9-04 tocca solo componenti condivisi |
| R4 | Test `theme.spec.js` o `scripts/theme-colors.mjs` rotti dai nuovi token | Bassa | Medio | Non rinominare i token letti dallo script; test unitari aggiornati in E9-02 |
| R5 | Manrope manca di glifi usati (simboli, frecce) | Bassa | Basso | Fallback di sistema nella catena font; verifica visiva |
| R6 | Accessibilità del pubblico peggiorata da restyling | Bassa | Alto | QA dedicato E9-06: tastiera, focus, contrasto, 200% zoom, chiaro/scuro |
| R7 | Bordi dei controlli interattivi sotto 3:1 (WCAG 1.4.11) e focus su body nel dialogo | Media | Medio | Task E9-08 con token bordo interattivo ≥3:1, focus trap nel dialogo e test dedicati |

---

## Task E9-01 — DESIGN.md, board riferimenti, task packet

**Agente:** project-manager
**Epic:** E9
**Dipendenze:** —
**Stato:** fatto (in PR)
**Contesto:** l'app non ha un documento di design; le regole visive sono sparse tra `AGENTS.md`, `docs/coding-standards.md` e `src/css/app.scss`. L'umano ha scelto direzione caldo/rigoroso, solo `banco`, chiaro+scuro, Manrope, pilota prenotazione pubblica.
**Obiettivo:** fissare fonte unica di design e backlog eseguibile dell'epic.
**Fuori scope:** codice, modifiche a UI o schema.
**Aree/file:** `docs/DESIGN.md`, `docs/design-references.md`, `docs/tasks/E9-design-system.md`.
**Criteri di accettazione:**
- [x] DESIGN.md con tema, palette chiaro/scuro con ruoli e contrasti, tipografia, componenti, spaziature, elevazione, do/don't, responsive, accessibilità, dark mode, guida agenti;
- [x] board dei riferimenti con "cosa prendiamo / cosa non prendiamo";
- [x] task packet completi con dipendenze e agenti unici.
**Test richiesti:** revisione umana.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** R1–R6 definiti sopra.
**Definition of Ready:** sì. **Definition of Done:** vedi `AGENTS.md`.

---

## Task E9-02 — Manrope self-hosted e token chiaro/scuro

**Agente:** frontend-quasar
**Epic:** E9
**Dipendenze:** E9-01
**Stato:** fatto (PR #34)
**Contesto:** `src/css/app.scss` è l'unica fonte dei colori; oggi il blocco `body.body--dark` ripete i valori del tema chiaro e non esiste un font self-hosted (si usa `Segoe UI`/system). `scripts/theme-colors.mjs` e `scripts/generate-icons.mjs` leggono token precisi da `app.scss`.
**Obiettivo:** introdurre Manrope Variable self-hosted e i token semantici completi per tema chiaro e scuro, senza cambiare layout né logica.
**User story:** come utilizzatore voglio un'interfaccia coerente e leggibile in chiaro e scuro, con un carattere caldo e definito, anche offline.
**Criteri di accettazione:**
- [x] Manrope Variable (licenza SIL OFL) in `public/fonts/` come `.woff2` subset latino, con file di licenza; nessuna CDN esterna;
- [x] `@font-face` in `src/css/app.scss` (pesi 200–800, `font-display: swap`), preload in `index.html`, fallback `'Segoe UI', system-ui, -apple-system, sans-serif`;
- [x] il font è incluso nel precache PWA (verificare `vite.config.js`);
- [x] tema chiaro: valori attuali confermati; aggiunti `--banco-primary-strong`, `--banco-hero-from`, `--banco-hero-to`, `--banco-on-hero`;
- [x] tema scuro: tutti i token di `docs/DESIGN.md` §2 sotto `body.body--dark`, con ombre e focus ring scuri;
- [x] `--q-*` mappati correttamente in entrambi i temi;
- [x] `scripts/theme-colors.mjs` continua a funzionare senza modifiche ai nomi dei token letti;
- [x] nessun colore letterale fuori da `src/css/app.scss`.
**Fuori scope:** selettore del tema (E9-03), modifiche a pagine/componenti, nuove dipendenze npm, cambio dei valori del tema chiaro salvo i token aggiunti.
**Aree/file:** `public/fonts/**`, `index.html`, `src/css/app.scss`, `vite.config.js`, `tests/unit/theme.spec.js`.
**Test richiesti:**
- unit: token chiave presenti in chiaro e scuro; nessun colore letterale fuori da `app.scss`; verifica contrasto (≥4.5 testo, ≥3 UI) sui principali token di `DESIGN.md`;
- e2e: nessuno (coperto in E9-03/E9-06);
- manuale: font visibile a 360px anche con rete disattivata dopo il primo caricamento.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** R1, R4, R5.
**Definition of Ready:** sì (contesto, criteri, dipendenze, fuori scope, agente). **DoD:** `AGENTS.md`.

---

## Task E9-03 — Tema scuro con selettore Sistema/Chiaro/Scuro

**Agente:** frontend-quasar
**Epic:** E9
**Dipendenze:** E9-02
**Stato:** fatto (PR #36)
**Contesto:** oggi non esiste un tema scuro reale né un modo per sceglierlo.
**Obiettivo:** attivare il tema scuro seguendo il sistema all'avvio e permettere la scelta Sistema/Chiaro/Scuro da Impostazioni, senza lampi all'avvio.
**User story:** come volontario voglio usare l'app in tema chiaro o scuro secondo le mie preferenze, e ritrovare la scelta al riavvio.
**Criteri di accettazione:**
- [x] all'avvio il tema segue `prefers-color-scheme`;
- [x] in `ImpostazioniPage` esiste la scelta Sistema / Chiaro / Scuro (componente Quasar, accessibile da tastiera, etichetta italiana);
- [x] la scelta è persistita in `localStorage` con chiave `banco_theme` ed è applicata prima del mount (nessun flash del tema sbagliato);
- [x] `<meta name="theme-color">` si aggiorna con il tema attivo;
- [x] tema chiaro e scuro sono verificati su tutte le pagine esistenti, compresi calendario, badge, statistiche, dialoghi e menu;
- [x] colori personalizzati degli eventi "altro" restano leggibili (solo accento, nessuna modifica ai dati);
- [x] il logout non cancella la preferenza del tema;
- [x] nessuna nuova dipendenza npm.
**Fuori scope:** restyling di pagine, modifica ai token (E9-02), backend/Directus.
**Aree/file:** `src/App.vue`, `src/main.js` o boot dedicato, `src/pages/ImpostazioniPage.vue`, eventuale store/composable del tema, `index.html`, `tests/unit/**`, `tests/e2e/**`.
**Test richiesti:**
- unit: logica di risoluzione del tema (sistema/chiaro/scuro) e persistenza;
- e2e: cambio tema da Impostazioni, ricarica pagina e verifica persistenza; verifica assenza di errori console;
- manuale: controllo visivo di ogni pagina in chiaro e scuro a 360px e desktop.
**Permessi/ruoli:** nessuna modifica; la scelta tema è locale all'utente.
**Rischi:** R2, R3.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E9-04 — Allineamento componenti condivisi

**Agente:** frontend-quasar
**Epic:** E9
**Dipendenze:** E9-02, E9-03
**Stato:** fatto (PR #38)
**Contesto:** i componenti condivisi (`PageHeader`, `EntityCard`, `StatCard`, `StatusBadge`, `EmptyState`) e le classi di `app.scss` devono riflettere `DESIGN.md` prima del pilota.
**Obiettivo:** allineare i componenti condivisi a tipografia, spaziature, raggi, focus, stati e linee guida di accessibilità di `DESIGN.md`, senza cambiare i dati mostrati.
**User story:** come volontario voglio schermate coerenti e facili da scansionare, con stati chiari anche senza distinguere i colori.
**Criteri di accettazione:**
- [x] `PageHeader` con titolo h1 e al massimo una azione primaria, compatto su mobile;
- [x] `EntityCard` e `StatCard` con raggio 16px, padding 16/20px, numeri tabulari;
- [x] `StatusBadge` mostra sempre icona + testo (mai solo colore) e mantiene i testi esistenti;
- [x] `EmptyState` con icona, titolo, frase e azione facoltativa;
- [x] banner e footer dialoghi allineati a `DESIGN.md` (focus ring, target 44px, safe-area);
- [x] hover, active, focus-visible e disabled definiti per gli elementi interattivi;
- [x] `prefers-reduced-motion` rispettato;
- [x] verificati in chiaro e scuro a 360px e desktop;
- [x] test esistenti aggiornati, nessuna regressione funzionale.
**Fuori scope:** riscrittura delle pagine, flusso pubblico (E9-05), logica di dominio.
**Aree/file:** `src/components/Staff/PageHeader.vue`, `EntityCard.vue`, `StatCard.vue`, `StatusBadge.vue`, `EmptyState.vue`, `src/components/Common/EntityCard.vue`, `src/css/app.scss`, relativi test.
**Test richiesti:**
- unit: `StatusBadge` con icona+testo; `StatCard`/`EmptyState` resa dei contenuti; nessuna regressione nei test componenti esistenti;
- e2e: nessuno specifico (coperto da E9-06);
- manuale: pagina rappresentativa per componente in chiaro/scuro.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** R2, R3.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E9-05 — Pilota flusso pubblico `/prenota`

**Agente:** frontend-quasar
**Epic:** E9
**Dipendenze:** E9-02, E9-04 (e E9-03 per verifica dark)
**Stato:** fatto (PR #40)
**Contesto:** il link pubblico `/prenota` è la superficie vista dalle famiglie: deve essere minimale, calda, leggibile e accessibile. È il pilota scelto dall'umano.
**Obiettivo:** applicare il design system all'intero flusso pubblico di prenotazione (calendario, scelta giorno, scelta slot, conferma, annullamento, esiti ed errori) senza cambiare regole o API.
**User story:** come persona che prenota un ritiro voglio capire subito cosa fare, scegliere giorno e orario con facilità e avere conferme chiare, anche da telefono e in tema scuro.
**Criteri di accettazione:**
- [x] `PublicBookingPage` e componenti `Public/*` allineati a `DESIGN.md` (larghezza 560px, passo unico, testi grandi, una azione primaria per passo);
- [x] calendario e slot con target ≥44px, stato selezionato con icona/forma oltre al colore;
- [x] dialoghi di conferma e annullamento full-screen su xs, focus gestito, footer con safe-area;
- [x] messaggi di successo/errore con `role="status"`/`role="alert"`, icona e testo, azione "Riprova" dove esiste oggi;
- [x] flusso usabile da tastiera (tab, invio, esc) e con screen reader;
- [x] verificato a 360px e desktop, chiaro e scuro, e a zoom testo 200%;
- [x] nessuna modifica a endpoint, payload, validazioni lato client o testi di dominio non concordati;
- [x] test esistenti (unit `publicBooking`/`public-booking.spec.js`) aggiornati e verdi.
**Fuori scope:** pagine staff, link pubblico lato backend/sicurezza (email come credenziale: fuori da questo epic), nuovi campi o regole di prenotazione.
**Aree/file:** `src/pages/PublicBookingPage.vue`, `src/components/Public/**`, `src/css/app.scss`, `tests/unit/publicBooking.spec.js`, `tests/e2e/public-booking.spec.js`.
**Test richiesti:**
- unit: utility e componenti pubblici modificati;
- e2e: flusso completo di prenotazione dal link pubblico a 360px e desktop;
- manuale: checklist accessibilità chiaro/scuro.
**Permessi/ruoli:** nessuna modifica; endpoint pubblico invariato.
**Rischi:** R6, R3.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E9-06 — QA accessibilità e regressione del pilota

**Agente:** qa-engineer
**Epic:** E9
**Dipendenze:** E9-05
**Stato:** fatto (PR #42)
**Contesto:** il pilota pubblico va verificato con evidenze su accessibilità, responsive e entrambi i temi.
**Obiettivo:** produrre evidenze di test (automatici dove possibile) che il flusso pubblico è accessibile, stabile e leggibile in chiaro e scuro.
**Criteri di accettazione:**
- [x] test E2E del flusso pubblico esteso a viewport mobile 360px e desktop, tema chiaro e scuro;
- [x] navigazione completa da tastiera con focus visibile e ordine logico;
- [x] verifica zoom 200% senza scroll orizzontale né contenuti tagliati;
- [x] verifica `prefers-reduced-motion`;
- [x] verifica ruoli `status`/`alert` e nomi accessibili dei controlli;
- [x] checklist contrasto compilata con esito per i token usati nel pilota (chiaro e scuro);
- [x] nessun test esistente rimosso o indebolito; suite verde;
- [x] eventuali difetti riportati al PM con passi di riproduzione, severità e task corretto.
**Fuori scope:** modifiche di codice applicativo, test su pagine staff, sicurezza del link pubblico.
**Aree/file:** `tests/e2e/public-booking.spec.js`, `tests/e2e/support/**`, `tests/unit/**` (solo test), `docs/testing.md` se necessario.
**Test richiesti:** unit/e2e come sopra; evidenze allegate alla PR.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** R6.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E9-08 — Fix accessibilità pilota: bordi interattivi e focus dialogo

**Agente:** frontend-quasar
**Epic:** E9
**Dipendenze:** E9-06
**Stato:** fatto (PR #44)
**Contesto:** il QA di E9-06 ha segnalato due difetti nel flusso pubblico `/prenota`, non corretti perché fuori scope `src/**`:
1. **Media — bordi interattivi sotto 3:1 (WCAG 1.4.11)**: `PublicMonthCalendar.vue` (`.public-calendar-day`), `BookingSlotPicker.vue` (`.slot-button`) e token `--banco-border` hanno rapporto 1.19–1.36:1 (chiaro) e 1.37–1.70:1 (scuro) sui controlli cliccabili; testo e stato selezionato sono leggibili ma il confine del controllo non raggiunge 3:1.
2. **Bassa — focus su `body` per un Tab nel dialogo**: in `BookingConfirmDialog.vue` / `BookingCancelDialog.vue` (QDialog), con focus su "Conferma prenotazione", un Tab porta `activeElement` su `body` senza focus visibile per un passo; il Tab successivo rientra su "Indietro". I controlli sottostanti non vengono raggiunti.
**Obiettivo:** chiudere i due difetti di accessibilità nel flusso pubblico e aggiornare le evidenze di test.
**Criteri di accettazione:**
- [x] nuovo token semantico per il bordo dei controlli interattivi (es. `--banco-border-interactive`) con contrasto ≥3:1 rispetto alle superfici adiacenti in tema chiaro e scuro, usato da celle calendario e slot (e da altri controlli interattivi del pilota che ne hanno bisogno);
- [x] nessuna modifica ai colori letterali fuori da `src/css/app.scss`; token documentato in `docs/DESIGN.md` §2 e §4;
- [x] nel dialogo di conferma e di annullamento il Tab resta intrappolato nel dialogo (nessun focus su `body`), con ordine logico e focus visibile; Shift+Tab e `Esc` corretti;
- [x] test: contrasto automatico del nuovo token (aggiornare `tests/unit/publicContrast.spec.js`), E2E tastiera aggiornato in `tests/e2e/public-booking.spec.js` per verificare che nessun Tab porti il focus su `body`;
- [x] `docs/testing.md` aggiornato con la checklist contrasto (nuova riga bordo interattivo);
- [x] nessuna modifica a endpoint, payload, logica di dominio, pagine staff, schema/permessi/backend.
**Fuori scope:** ridisegno delle pagine, altri difetti estetici, sicurezza del link pubblico, nuove dipendenze npm.
**Aree/file:** `src/components/Public/PublicMonthCalendar.vue`, `BookingSlotPicker.vue`, `BookingConfirmDialog.vue`, `BookingCancelDialog.vue`, `src/css/app.scss`, `tests/unit/publicContrast.spec.js`, `tests/e2e/public-booking.spec.js`, `docs/DESIGN.md`, `docs/testing.md`.
**Test richiesti:**
- unit: contrasto del nuovo token ≥3:1 chiaro/scuro; test esistenti verdi;
- e2e: flusso pubblico e navigazione da tastiera verde, nessun focus su `body` nel dialogo;
- manuale: verifica visiva del perimetro dei controlli e del focus in chiaro/scuro a 360px e desktop.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** R6, R7.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E9-07 — Documentazione e allineamento regole

**Agente:** architect
**Epic:** E9
**Dipendenze:** E9-08
**Stato:** fatto (PR #46)
**Contesto:** dopo l'implementazione, le regole devono rimandare a `DESIGN.md` come fonte unica.
**Obiettivo:** allineare documentazione e istruzioni degli agenti al design system, senza modifiche al codice.
**Criteri di accettazione:**
- [x] `AGENTS.md` cita `docs/DESIGN.md` tra i documenti da leggere e tra le regole di UI;
- [x] `docs/coding-standards.md` rimanda a `DESIGN.md` per tipografia, componenti e accessibilità;
- [x] `docs/architecture.md` aggiorna la sezione "Tema e colori" con token chiaro/scuro, selettore Sistema/Chiaro/Scuro, `banco_theme`, `theme-color` dinamico e `theme-colors.mjs`;
- [x] `CHANGELOG.md` aggiornato con l'epic;
- [x] nessuna contraddizione tra i documenti e `DESIGN.md`.
**Fuori scope:** modifiche a codice, UI, schema Directus.
**Aree/file:** `AGENTS.md`, `docs/coding-standards.md`, `docs/architecture.md`, `CHANGELOG.md`.
**Test richiesti:** nessuno di codice; revisione umana.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** nessuno rilevante.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Esito epic e prossimi passi (fuori scope E9)

**Tutti i task E9-01..E9-08 sono fatti.** Evidenze: CI verde su ogni PR, `npm test` 23 file / 261 test, E2E pubblici 15/15 (desktop e mobile 360, chiaro e scuro), checklist contrasto in `docs/testing.md`, difetti E9-06 chiusi in E9-08.

Prossimi passi consigliati (da pianificare a parte):
- applicare `DESIGN.md` alle pagine staff (distribuzione, assistiti, calendario, statistiche, volontari) con un pilota dedicato;
- allineare `PublicBookingPage` o altre pagine residue eventualmente rimaste con stili legacy;
- estendere lo stesso metodo alle altre app (`volontari`, `ricette`, `maigret`) partendo da `ricette/docs/UI.md`;
- riprendere i problemi di sicurezza di `Global/analysis/banco.md` (link pubblico con email come credenziale, refresh token in `localStorage`, MFA admin).
