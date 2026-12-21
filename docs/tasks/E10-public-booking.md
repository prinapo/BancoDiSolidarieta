# Epic E10 — Correzioni pagina pubblica `/prenota` (base pre-E9)

**Data:** 2026-12-21
**Stato epic:** in corso (E10-08 in review, PR #61)
**Base:** `main` dopo revert E9 (`b7fda7b`, albero identico a `31f07b0`). La UI E9 è parcheggiata nel branch `archive/e9-design`. Development mostra la build pre-E9.
**Richiesta:** feedback diretto dell'umano sulla pagina pubblica `/prenota`. Si procede un pezzo alla volta, con PR piccole e verifica su development solo dopo OK.

## Decisioni approvate
- **Header pubblico uguale alle altre pagine**: stessa barra (`q-header` con nome banco), senza menu; a destra resta l'accesso staff. Niente hero con gradiente/icona diversa.
- **Nome banco dinamico** dal campo impostazioni `nome_banco` (fallback `Banco di Solidarietà`) in tutti gli header: pagine staff, pagina pubblica, login.
- **Logo**: per ora NON si mette nelle pagine; `originaldata/logo.svg` resta per un task futuro.
- **Istruzioni**: icona **i** accanto a "Prenota il tuo ritiro" → modale con le informazioni; niente paragrafo lungo nel hero.
- **Email e identità**:
  - primo accesso (nessuna email salvata): campo email da compilare, come oggi;
  - email presente: una sola riga compatta con `email · Cambia`, senza "Stai prenotando come" né "Email riconosciuta";
  - email non riconosciuta: resta la possibilità di cambiare/inserire l'email tramite **Cambia**;
  - senza email non si prosegue;
  - email riconosciuta senza famiglie associate: nessun blocco famiglie, si procede a Data/Ora e si verifica in consegna.
- **Assistiti**: "Chi ritira" → **Assistiti**; niente istruzioni inline, icona **i** → modale istruzioni; elenco famiglie molto più compatto.
- **Calendario**: titolo "Calendario" → **Data**; celle giorno quadrate esatte (≥44px a 360px).
- **Orari**: titolo "Scegli l'orario" → **Ora**, con la data accanto; via "slot da 3 minuti"; quadrati identici ai giorni del calendario; griglia a 7 colonne di partenza che si adatta alla larghezza come oggi; testo orario non in grassetto.
- **Desktop**: resta come nella pre-E9 (contenitore 920px centrato, colonna singola).

## Avanzamento

| ID | Task | Agente | Dipende da | Stato |
|---|---|---|---|---|
| E10-01 | Info pubbliche del banco (`GET /public/info`) | backend-directus | — | Fatto (PR #50) |
| E10-02 | Header unificato, nome dinamico, riga identità e modale istruzioni | frontend-quasar | E10-01 | Fatto (PR #52) |
| E10-03 | Blocco Assistiti compatto e modale istruzioni | frontend-quasar | E10-02 | Fatto (PR #54) |
| E10-04 | Calendario quadrato, titoli Data/Ora, slot quadrati | frontend-quasar | E10-03 | Fatto (PR #55) |
| E10-05 | QA: test unit/E2E e verifica 360px/desktop | qa-engineer | E10-04 | Fatto (PR #56) |
| E10-07 | Fix restituzione focus alla chiusura dei modali | frontend-quasar | E10-05 | Fatto (PR #58) |
| E10-06 | Deploy development (frontend + estensione banco-api) | devops-release | E10-07 + OK umano | Fatto |
| E10-08 | Menu nell'header pubblico per utenti loggati | frontend-quasar | E10-06 | Fatto (PR #61) |

## Note emerse dall'implementazione

- **E10-01** (PR #50): aggiunto `GET /api/banco-api/public/info` → `{ bankName, pickupLocation }`, fallback `Banco di Solidarietà`/`""`, solo questi due campi; test `tests/unit/publicInfo.spec.js` (3 test); `docs/api.md` e `docs/backend.md` aggiornati.
- **E10-02** (PR #52): nuovo store `src/stores/bankInfo.js` + servizio `getPublicInfo` (fallback `Banco di Solidarietà`/`""`), nome banco dinamico in `MainLayout`, `LoginPage`, header pubblico e `document.title`; header pubblico unificato senza menu; "Prenota il tuo ritiro" con icona info → modale istruzioni + luogo di ritiro; riga identità compatta `email · Cambia` (rimosse "Stai prenotando come" e "Email riconosciuta"); primo accesso con campo email e calendario nascosto finché manca l'email. Contenitore desktop ripristinato a **920px** come pre-E9 (correzione a un errore iniziale del task packet).
- **E10-03**: nuovo componente `src/components/Public/PublicAssistitiCard.vue`; titolo card **Assistiti**; istruzioni rimosse dal corpo e spostate in `q-dialog` accessibile (icona info con `aria-label`, chiusura con Esc, X e "Ho capito"); lista famiglie compatta con `q-option-group`/checkbox dense, righe da 44px, testo che va a capo e nessun overflow a 360px; per volontario riconosciuto senza famiglie il blocco Assistiti e il campo "Codice assistito" sono nascosti (si prosegue a Data/Ora); per email non riconosciuta resta il campo "Codice assistito (opzionale)" dentro Assistiti (comportamento di prenotazione invariato). Utility pure `hasAssignedAssistiti`/`showAssistitiBlock`/`assistitiInstructions` testate in `tests/unit/publicBooking.spec.js`; componente testato in `tests/unit/publicAssistitiCard.spec.js` (Vitest jsdom con plugin Vue/Quasar in `vitest.config.js`); E2E aggiornati in `tests/e2e/public-booking.spec.js` con fixture usa-e-getta per i casi volontario con/senza famiglie.
- **E10-04** (PR #55): titolo calendario **Data**; celle giorno e bottoni orario quadrati (`aspect-ratio: 1 / 1`) con classi condivise `.public-square-grid`/`.public-square-cell` in `src/css/app.scss` (7 colonne, stesso gap/bordo/raggio); cella 44.56px a 360px (gutter mobile 8px + card padding 10px) e 117.14px a 1280px, nessuno scroll orizzontale, contenitore desktop 920px invariato. Titolo orari **Ora · <data>** tramite utility `slotPickerTitle` (label data senza anno, testata in `tests/unit/publicBooking.spec.js`), rimossa la scritta "slot da 3 minuti"; testo orario `font-weight: 500`. E2E aggiornati (`Data`, `Ora · …`) con nuovo test misure celle a 360px/1280px.
- **E10-05** (PR #56): E2E pubblici resi deterministici (10/10 in locale): selezione famiglie per etichetta, fixture temporanea evento con cleanup, verifica accessibilità modali (role dialog, aria-modal, focus, Esc), testi aggiornati (assenza vecchi testi), misure 360px/1280px; `docs/testing.md` aggiornato. Difetto segnalato → **E10-07**: chiudendo i modali info/Assistiti con X o "Ho capito" il focus non torna al trigger (con Esc sì).
- **E10-07** (PR #58): composable condivisa `src/composables/useDialogFocusReturn.js`; chiusura con X, "Ho capito" ed Esc di entrambi i modali `/prenota` riporta il focus al pulsante trigger; E2E aggiornati per X/"Ho capito"/Esc su entrambi i modali e test unit della composable.
- **E10-06** (deploy development): frontend pubblicato il 2026-12-21 (`v0.1.59`, asset finali `index-pOGlS0Wi.js` / `index-D_j1O-Vc.css`); endpoint `GET https://api-dev.bdsgp2.org/banco-api/public/info` attivo (HTTP 200, CORS ok) servito da `banco-directus-1` (porta 8057, estensione dal repo); smoke test superato su `https://development.bdsgp2.org` (`/`, `/prenota`, `/server/health`). Nota: versione non incrementata, `releases/v0.1.59/` sovrascritta più volte; valutare bump versione per i prossimi rilasci.

- **E10-08** (PR #61): estratto `AppMenuDrawer.vue` + composable `useAppMenu` (voci/gruppi/stato drawer/visibilità) condivisi tra `MainLayout.vue` e `PublicBookingPage.vue`; su `/prenota` pulsante hamburger e drawer compaiono solo per staff autenticato con voci di menu (nessun menu per non loggati e volontari), con stesse voci/gruppi/route e `show-if-above` del layout staff. Test unit `tests/unit/useAppMenu.spec.js` (6) ed E2E in `public-booking.spec.js` (non loggato, staff desktop/mobile 360px con navigazione, volontario) + `roles.spec.js` (menu staff invariato e attesa livello stabilizzata); 18/18 E2E locali verdi, lint/test/build verdi.

## Rischi

| ID | Rischio | Mitigazione |
|---|---|---|
| R1 | Il nuovo endpoint pubblico espone dati sensibili | Restituire solo `bankName` e `pickupLocation`; nessun dato di assistiti/volontari; test dedicato |
| R2 | Test E2E esistenti dipendono dai testi "Calendario"/"Scegli l'orario"/"Stai prenotando come" | Aggiornare i selettori/test mantenendo la copertura |
| R3 | Regressioni su layout desktop pre-E9 | Mantenere contenitore 920px; verifica 1280px oltre a 360px |
| R4 | Celle troppo piccole su 360px dopo il passaggio a quadrati | Ricalibrare padding/gap mantenendo target ≥44px e nessuno scroll orizzontale |
| R5 | Nome banco non disponibile all'avvio (rete/errore) | Fallback `Banco di Solidarietà`, nessun blocco del flusso |

---

## Task E10-01 — Info pubbliche del banco

**Agente:** backend-directus
**Epic:** E10
**Dipendenze:** —
**Contesto:** `readSettings()` legge `nome_banco` in `settings.bankName` e `luogo_ritiro` in `settings.pickupLocation`, ma la pagina pubblica e il login hanno il nome scritto nel codice. Serve un modo pubblico e sicuro per leggere nome (e luogo di ritiro per il modale informativo).
**Obiettivo:** esporre le informazioni pubbliche del banco con un endpoint dedicato.
**Criteri di accettazione:**
- [x] nuovo endpoint `GET /banco-api/public/info` (senza autenticazione) che risponde `{ bankName, pickupLocation }` leggendo le impostazioni;
- [x] nessun altro dato delle impostazioni esposto (niente `adminEmail`, slug, template, ecc.);
- [x] fallback `bankName: 'Banco di Solidarietà'`, `pickupLocation: ''` se mancano;
- [x] risposta senza cache lato client o con intestazioni coerenti al resto degli endpoint pubblici;
- [x] `docs/api.md` aggiornato con contratto ed esempio;
- [x] test backend/unitari aggiunti o aggiornati.
**Fuori scope:** frontend, modifiche a schema/permessi Directus, logo.
**Aree/file:** `directus/extensions/banco-api/src/**`, `docs/api.md`, test backend.
**Test richiesti:** unit/integration endpoint (valori da impostazioni, fallback, campi ammessi).
**Permessi/ruoli:** endpoint pubblico sola lettura di due campi non sensibili.
**Rischi:** R1.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E10-02 — Header unificato, nome dinamico, riga identità e modale istruzioni

**Agente:** frontend-quasar
**Epic:** E10
**Dipendenze:** E10-01
**Contesto:** la pagina pubblica ha un hero diverso dall'header delle pagine staff; il nome banco è scritto nel codice in `PublicBookingPage.vue`, `MainLayout.vue`, `LoginPage.vue`; le istruzioni occupano troppo spazio; la card identità è ingombrante.
**Obiettivo:** rendere l'header pubblico coerente con il resto dell'app, con nome banco dinamico, una riga identità compatta e le istruzioni dentro un modale.
**Criteri di accettazione:**
- [x] servizio/store frontend per `GET /banco-api/public/info` con fallback `Banco di Solidarietà`;
- [x] nome banco dinamico in `MainLayout.vue`, `LoginPage.vue` e header pubblico (anche `<title>` della pagina pubblica se opportuno);
- [x] header pubblico con la stessa barra delle altre pagine (q-header/q-toolbar, nome banco), senza menu/drawer; a destra resta l'accesso staff con `aria-label`;
- [x] "Prenota il tuo ritiro" con icona **i** (`aria-label` italiano) che apre un `q-dialog` accessibile con le istruzioni (testo attuale del hero, più luogo di ritiro se valorizzato); niente paragrafo lungo nel hero;
- [x] primo accesso senza email: card/campo email come oggi (non si prosegue senza email);
- [x] email presente: una sola riga compatta con `email` e bottone **Cambia**; rimossi "Stai prenotando come" e "Email riconosciuta"; premendo Cambia si torna al campo email;
- [x] nessun layout desktop nuovo: contenitore pubblico 920px centrato come pre-E9;
- [x] test esistenti aggiornati se cambiano i selettori, senza indebolirli.
**Fuori scope:** blocco Assistiti (E10-03), calendario/orari (E10-04), logo, tema scuro/E9.
**Aree/file:** `src/services/public.service.js`, `src/stores/publicBooking.js` (o store info dedicato), `src/layouts/MainLayout.vue`, `src/pages/LoginPage.vue`, `src/pages/PublicBookingPage.vue`, `src/css/app.scss` se necessario, test collegati.
**Test richiesti:** unit store/servizio info (successo/fallback); E2E primo accesso email, email salvata con riga identità e Cambia.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** R2, R3, R5.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E10-03 — Blocco Assistiti compatto e modale istruzioni

**Agente:** frontend-quasar
**Epic:** E10
**Dipendenze:** E10-02
**Contesto:** la card "Chi ritira" contiene istruzioni lunghe, un titolo da cambiare e una lista famiglie poco compatta; per volontari riconosciuti senza famiglie il blocco non serve.
**Obiettivo:** rinominare in "Assistiti", spostare le istruzioni in un modale e compattare l'elenco famiglie.
**Criteri di accettazione:**
- [x] titolo card "Assistiti" (da "Chi ritira");
- [x] istruzioni rimosse dal corpo e disponibili tramite icona **i** (`aria-label` italiano) che apre un modale accessibile con gli stessi contenuti;
- [x] elenco famiglie molto più compatto (spaziature/righe ridotte, checkbox dense) mantenendo target e leggibilità a 360px;
- [x] email riconosciuta senza famiglie associate: nessun blocco Assistiti e nessun campo "Codice assistito", si prosegue a Data/Ora; verifica in consegna;
- [x] email non riconosciuta: resta possibile cambiare/inserire l'email; comportamento di prenotazione invariato (famiglia associata in consegna);
- [x] test unit/E2E aggiornati, senza indebolirli.
**Fuori scope:** header/identità (E10-02), calendario/orari (E10-04), modifiche a API/permessi.
**Aree/file:** `src/pages/PublicBookingPage.vue`, eventuale componente per la lista famiglie, `tests/unit/**`, `tests/e2e/public-booking.spec.js`.
**Test richiesti:** unit stato/visibilità blocco per volontario con famiglie, senza famiglie, non riconosciuto; E2E del flusso.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** R2.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E10-04 — Calendario quadrato, titoli Data/Ora, slot quadrati

**Agente:** frontend-quasar
**Epic:** E10
**Dipendenze:** E10-03
**Contesto:** celle giorno non quadrate (min-height 58/48px vs ~42px di larghezza), titoli da cambiare, orari rettangolari e con testo in grassetto.
**Obiettivo:** rendere giorni e orari quadrati e coerenti, aggiornare i titoli.
**Criteri di accettazione:**
- [ ] titolo calendario "Calendario" → **Data**;
- [ ] celle giorno quadrate (`aspect-ratio: 1`), stesso raggio/bordo, con padding/gap ricalibrati: quadrati esatti, ≥44px a 360px e nessuno scroll orizzontale;
- [ ] titolo "Scegli l'orario" → **Ora**, con la data accanto (es. `Ora · lunedì 22 dicembre`);
- [ ] rimossa la scritta "slot da 3 minuti";
- [ ] bottoni orario quadrati identici ai giorni del calendario (stessa forma, bordo, raggio, dimensione);
- [ ] griglia orari a 7 colonne di partenza come il calendario, poi si adatta alla larghezza come oggi;
- [ ] testo dell'ora non in grassetto;
- [ ] layout desktop pre-E9 invariato (920px centrato);
- [ ] test aggiornati, senza indebolirli.
**Fuori scope:** header/identità/Assistiti (E10-02/E10-03), logica di prenotazione, backend.
**Aree/file:** `src/components/Public/PublicMonthCalendar.vue`, `src/components/Public/BookingSlotPicker.vue`, `src/pages/PublicBookingPage.vue`, test collegati.
**Test richiesti:** unit se ci sono utility toccate; E2E flusso pubblico aggiornato; verifica visiva 360px e 1280px.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** R2, R3, R4.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E10-05 — QA test unit/E2E e verifica 360px/desktop

**Agente:** qa-engineer
**Epic:** E10
**Dipendenze:** E10-04
**Contesto:** dopo le modifiche a header, email, Assistiti, calendario e orari serve evidenza che il flusso pubblico resta corretto e accessibile.
**Obiettivo:** aggiornare/estendere i test del flusso pubblico e produrre evidenze per mobile 360px e desktop.
**Criteri di accettazione:**
- [x] E2E del flusso pubblico verdi: primo accesso con email, email salvata con Cambia, volontario con famiglie, senza famiglie, non riconosciuto, prenotazione e annullamento;
- [x] verifica 360px e 1280px: nessuno scroll orizzontale, celle giorno e orari quadrate, target ≥44px;
- [x] verifica testi: "Data", "Ora" con data, nessuna occorrenza di "slot da 3 minuti" / "Stai prenotando come" / "Email riconosciuta" / "Chi ritira";
- [x] nessun test rimosso o indebolito; suite unit/E2E verde;
- [x] difetti riportati al PM con passi di riproduzione e severità.
**Fuori scope:** modifiche a codice applicativo, deploy.
**Aree/file:** `tests/e2e/public-booking.spec.js`, `tests/e2e/support/**`, `tests/unit/**`.
**Test richiesti:** come sopra; evidenze in PR.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** R2, R4.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E10-07 — Fix restituzione focus alla chiusura dei modali

**Agente:** frontend-quasar
**Epic:** E10
**Dipendenze:** E10-05
**Stato:** pronto
**Contesto:** il QA di E10-05 ha trovato un difetto di accessibilità (severità bassa): chiudendo con X o "Ho capito" i modali informazioni e Assistiti in `/prenota`, il focus non torna al pulsante che li ha aperti (`document.activeElement` è `span.q-focus-helper`); con Esc torna correttamente.
**Obiettivo:** restituire il focus al trigger alla chiusura dei modali con qualsiasi mezzo (X, "Ho capito"/conferma, Esc, click fuori se previsto).
**Criteri di accettazione:**
- [x] chiusura del modale info e del modale Assistiti con X, "Ho capito" e Esc riporta il focus al pulsante trigger;
- [x] nessuna modifica a contenuti, testi, logica di prenotazione;
- [x] test E2E aggiornato per coprire X/"Ho capito" oltre a Esc;
- [x] `npm run lint`, `npm test`, `npm run build:dev` verdi.
**Fuori scope:** altri modali, header, calendario, backend.
**Aree/file:** `src/pages/PublicBookingPage.vue`, `src/components/Public/PublicAssistitiCard.vue`, `tests/e2e/public-booking.spec.js`.
**Test richiesti:** E2E focus return per X e "Ho capito" su entrambi i modali.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** bassi.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Task E10-06 — Deploy development

**Agente:** devops-release
**Epic:** E10
**Dipendenze:** E10-05 + OK umano
**Contesto:** dopo la verifica locale e QA si pubblica in development per il controllo visivo dell'umano.
**Criteri di accettazione:**
- [x] deploy solo development (`npm run release:dev -- --yes`), nessuna azione su produzione;
- [x] smoke test e verifica build servita su `https://development.bdsgp2.org`, incluso `/prenota`;
- [x] riportare release/versione e note su cache/service worker.
**Fuori scope:** produzione, modifiche al codice.
**Aree/file:** — (solo deploy).
**Test richiesti:** smoke test documentato.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** nessuno rilevante.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.

---

## Esito epic E10

Tutti i task E10-01..E10-07 e il deploy development sono completati. Evidenze: CI verde su ogni PR, 21 file / 168 test unit, E2E pubblici 10/10 in locale, smoke test development superato. Stato live su `https://development.bdsgp2.org/prenota`.

---

## Task E10-08 — Menu nell'header pubblico per utenti loggati

**Agente:** frontend-quasar
**Epic:** E10
**Dipendenze:** E10-06
**Stato:** pronto
**Contesto:** dopo E10-02 l'header pubblico usa la stessa barra delle pagine staff ma senza menu. L'umano chiede che l'header sia sempre lo stesso: il menu (pulsante hamburger + drawer) deve esserci quando un utente è loggato e non apparire se non è loggato.
**Obiettivo:** mostrare nell'header di `/prenota` lo stesso menu delle pagine staff quando l'utente è autenticato con voci di menu, senza duplicare la logica.
**Criteri di accettazione:**
- [ ] su `/prenota` da non loggato: nessun pulsante menu e nessun drawer;
- [ ] su `/prenota` da utente staff loggato (livello con voci di menu, come in `MainLayout`): pulsante menu visibile che apre lo stesso drawer con le stesse voci/gruppi del `MainLayout`; navigazione verso le pagine funzionante; breakpoint show-if-above coerente con `MainLayout`;
- [ ] header visivamente uguale tra pagine staff e pagina pubblica (stessa barra, nome banco, ecc.); restano invariati accesso staff a destra e banner del volontario;
- [ ] logica menu/drawer condivisa tra `MainLayout.vue` e `PublicBookingPage.vue` (estrarre componente condiviso o composable, niente duplicazione);
- [ ] volontario loggato: comportamento invariato (nessun menu se `MainLayout` non lo mostra per i volontari);
- [ ] test esistenti aggiornati/aggiunti (non loggato senza menu; staff loggato con menu e navigazione; menu staff invariato), senza indebolirli;
- [ ] `npm run lint`, `npm test`, `npm run build:dev` verdi.
**Fuori scope:** modifiche alle voci di menu o ai permessi, altre pagine, backend.
**Aree/file:** `src/pages/PublicBookingPage.vue`, `src/layouts/MainLayout.vue`, eventuale componente/composable condiviso, `src/utils/roles.js` (solo lettura), test collegati.
**Test richiesti:** unit se si estrae logica; E2E su `/prenota` non loggato e loggato staff.
**Permessi/ruoli:** nessuna modifica.
**Rischi:** bassi; verificare che il drawer su `/prenota` non copra/rompa il layout pubblico.
**Definition of Ready:** sì. **DoD:** `AGENTS.md`.
