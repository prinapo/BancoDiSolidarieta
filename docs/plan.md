# Piano completo — BancoDiSolidarieta

**Versione:** 1.0  
**Data:** 2026-12-03  
**Stato:** piano di sviluppo, da approvare prima dell’implementazione  
**Modalità:** Plan mode — nessuna modifica al repository in questa fase

---

## 0. Decisioni di base

| Voce | Decisione |
|---|---|
| Nome progetto | **BancoDiSolidarieta** |
| Repository | GitHub Free, **repo pubblico** `prinapo/BancoDiSolidarieta` (adozione da altri banchi) |
| Cartella locale | `/home/ubuntu/banco` |
| Modello adozione | **Single-tenant**: ogni banco clona/deploya la propria istanza con il proprio database |
| Backend | **Directus 11.x** + PostgreSQL 16 |
| Frontend | Quasar 2 + Vue 3 + Pinia + Axios |
| Estensione backend | Directus endpoint extension `banco-api` |
| Test | Vitest + Playwright |
| CI | GitHub Actions Free (repo pubblico, runner standard) |
| Ambienti | `local` (agente), `dev` (opzionale, dati finti), `prod` (solo umano) |
| Accesso agente | Solo sviluppo locale/dev. **Mai produzione, mai dati reali, mai segreti di produzione.** |
| Licenza codice | **MIT** per il codice applicativo; Directus ha licenza separata (BSL 1.1 su 11.x) |
| Deploy produzione | **VPS IONOS separata**, Docker + nginx, gestita solo dall’umano; l’agente prepara il pacchetto di handoff e non ha accesso alla produzione |
| Dominio | **Da creare su IONOS** — da ricordare a M0, M3 e M6 |
| Link prenotazione | **URL pubblico unico, sempre lo stesso**, inviato su WhatsApp ogni 15 giorni |

### 0.1 Repository pubblico e adozione

Il repository è pubblico perché altri banchi di solidarietà possano adottarlo. Questo impone alcune regole:

- **Nessun dato reale, nessun segreto, nessuna configurazione di produzione** nel repository.
- `README.md` con installazione, configurazione, ruoli, deploy e screenshot.
- `LICENSE` MIT per il codice applicativo.
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`.
- `docs/adoption.md`: come un altro banco crea la propria istanza, cambia nome/logo, importa i propri dati e configura il calendario.
- Seed e dati demo completamente finti.
- Ogni banco ha **la propria VPS, il proprio database e il proprio Directus**: non è un SaaS multi-tenant.
- Le configurazioni specifiche (nome, logo, contatti, orari, cause) vivono in impostazioni Directus o variabili d’ambiente, non nel codice.
- Le PR esterne sono benvenute, ma passano da CI, review e regole di sicurezza.

### Perché Directus 11

- È lo stesso stack di `volontari` e `ricette`.
- Directus 11 evita il cambio licenza di Directus 12.
- Directus dà admin, ruoli, file, REST/GraphQL e CRUD pronti.
- La logica verticale (prenotazioni, check-in, statistiche) resta in una estensione server-side.
- Lo schema e i dati restano PostgreSQL, quindi il progetto è migrabile in futuro.

---

## 1. Obiettivo e perimetro

### 1.1 Obiettivo

Costruire un portale per gestire:

- assistiti singoli e nuclei familiari;
- contatti e stati attivo/sospeso;
- richieste di assistenza con stati e causa di terminazione;
- volontari e assegnazioni alle famiglie;
- distribuzioni ogni 16 giorni, con turni Martedì/Giovedì;
- prenotazione del ritiro;
- check-in “arrivato/non venuto”;
- statistiche, alert e export;
- documenti (ISEE, carta d’identità, modulo visita);
- magazzino, in una fase successiva.

### 1.2 MVP

L’MVP deve permettere di sostituire l’Excel per l’operatività quotidiana:

- anagrafica assistiti e contatti;
- richieste e stati;
- volontari e assegnazioni;
- calendario turni;
- lista di distribuzione;
- check-in;
- conteggi e statistiche base;
- import delle 62 famiglie;
- export Excel/CSV;
- ruoli e permessi;
- audit delle modifiche.

### 1.3 Fuori scope MVP

- contabilità;
- donazioni e soci;
- SMS/WhatsApp automatici;
- app mobile nativa;
- modalità offline completa;
- multi-organizzazione;
- BI avanzata;
- magazzino completo (fase 4).

---

## 2. Architettura

### 2.1 Vista d’insieme

```text
Quasar SPA / PWA
   │ HTTPS
   ▼
Directus 11 REST API
   ├─ collezioni, campi, relazioni
   ├─ ruoli, policy, permessi
   ├─ file privati
   ├─ autenticazione
   └─ estensione /banco-api
         ├─ prenotazioni (capienza, finestra, link pubblico)
         ├─ check-in (idempotente, transazionale)
         ├─ chiusura turno
         ├─ statistiche
         └─ link volontario non autenticato
   │
   ▼
PostgreSQL 16
```

### 2.2 Frontend

- Quasar SPA, mobile-first.
- Pinia per stato UI.
- Axios con interceptor auth/refresh.
- Layer `usecases/` per le azioni di business.
- `state-machines/` per gli stati persistiti.
- `services/` per le chiamate Directus.
- `utils/` per funzioni pure.
- PWA installabile su tablet/telefono.

### 2.3 Backend

- Directus 11.x pinned.
- Collezioni e permessi creati con bootstrap idempotente + snapshot.
- Estensione `directus/extensions/banco-api` per le operazioni critiche.
- SQL views per statistiche, se necessario.
- File privati con permessi per ruolo.
- Email opzionale via SMTP Directus.

### 2.4 Perché l’estensione server-side

Alcune regole non possono stare solo nel frontend:

- capienza e disponibilità di un turno;
- una sola prenotazione attiva per assistito/ciclo;
- link pubblico unico e revocabile;
- check-in idempotente;
- chiusura turno;
- statistiche;
- permessi del volontario di distribuzione.

L’estensione usa i servizi interni Directus e, dove serve, una transazione SQL.

### 2.5 Dev/prod parity

L’agente lavora in locale con Docker Compose. La produzione usa lo stesso schema, le stesse immagini pinned e gli stessi script, ma con:

- `.env` diversi;
- volumi persistenti;
- reverse proxy Caddy/Nginx;
- backup;
- TLS;
- accesso limitato.

Nessun segreto di produzione nel repository. Nessun dato reale in sviluppo.

---

## 3. Modello dati

### 3.1 Entità

| Entità | Scopo | Campi chiave |
|---|---|---|
| `Assistiti` | Nucleo o singolo | `id`, `codice_esterno`, `tipo`, `denominazione`, `stato`, `causa_terminazione`, `data_inizio`, `data_fine`, `indirizzo`, `zona`, `note` |
| `Contatti` | Persone del nucleo | `id`, `assistito`, `nome`, `cognome`, `relazione`, `data_nascita`, `CF`, `telefono`, `email`, `stato` |
| `RichiesteAssistenza` | Pratica | `id`, `assistito`, `tipo`, `stato`, `data_richiesta`, `data_esito`, `causa`, `note`, `operatore` |
| `Volontari` | Anagrafica volontari | `id`, `user_id`, `nome`, `cognome`, `email`, `telefono`, `ruolo`, `stato` (`attivo`/`sospeso`/`da_verificare`) |
| `AssegnazioniVolontari` | Volontario ↔ assistito | `id`, `volontario`, `assistito`, `ruolo`, `data_inizio`, `data_fine` |
| `LinkPrenotazione` | Link pubblico unico | `id`, `slug`, `attivo`, `revocato_at`, `created_by` |
| `CalendarioAperture` | Regole di apertura ricorrenti | `id`, `nome`, `rrule`, `timezone`, `ora_inizio`, `ora_fine`, `duration_min`, `max_per_slot` (default 3), `valid_from`, `valid_to`, `attivo` |
| `EccezioniCalendario` | Eccezioni a una singola occorrenza | `id`, `calendario`, `occurrence_date`, `tipo` (`cancellata`/`spostata`/`straordinaria`), `new_start`, `new_end`, `note` |
| `CicliDistribuzione` | Ciclo di 16 giorni | `id`, `data_inizio`, `data_fine`, `stato` |
| `Turni` | Giornata di distribuzione | `id`, `ciclo`, `data`, `gruppo`, `ora_inizio`, `ora_fine`, `capienza_max`, `soglia_min`, `stato` |
| `Prenotazioni` | Ritiro prenotato | `id`, `assistito`, `volontario`, `turno`, `slot_inizio`, `slot_fine`, `canale`, `stato`, `email_inserita`, `created_by`, `sostituisce`, `note` |
| `Consegne` | Esito reale | `id`, `assistito`, `turno`, `prenotazione`, `esito`, `motivo`, `ufficiale`, `ritirato_da`, `operatore`, `timestamp` |
| `Documenti` | ISEE, CI, visite | `id`, `assistito`, `contatto`, `tipo`, `file`, `data_documento`, `data_scadenza`, `stato`, `verificato_da` |
| `Visite` | Visita domiciliare | `id`, `assistito`, `data`, `volontari`, `esito`, `criticita`, `allegati`, `prossima_visita` |
| `Prodotti` | Magazzino futuro | nome, categoria, unità, allergeni, scorta minima |
| `Lotti` | Magazzino futuro | prodotto, lotto, scadenza, quantità, ubicazione |
| `MovimentiMagazzino` | Magazzino futuro | lotto, tipo, quantità, motivo, utente, timestamp |
| `Eventi` | Audit | entità, azione, utente, timestamp, dettaglio |

### 3.2 Stati

**Assistito**

```text
in_valutazione → attivo → sospeso → attivo
attivo/sospeso → terminato (causa obbligatoria)
terminato → riaperto (solo admin, con nuova richiesta)
```

**Richiesta**

```text
bozza → inviata → in_valutazione → approvata → attiva → sospesa → terminata
                                                              └→ rifiutata
```

**Prenotazione**

```text
prenotata → confermata → ritirata
                      ├→ non_ritirata
                      └→ annullata
```

**Turno**

```text
pianificato → aperto → chiuso
                    └→ annullato
```

**Documento**

```text
da_verificare → valido
             ├→ scaduto
             └→ rifiutato
```

### 3.3 Regole di business

**Decise**

- Il manager definisce giorni e ore di apertura con un **vero calendario interno**, con ricorrenza in stile meeting:
  - ogni Martedì e Mercoledì;
  - ogni 2 settimane;
  - a partire da una data;
  - fino a una data o senza fine;
  - con possibilità di **spostare o cancellare una singola occorrenza** per chiusure, festività o sovrapposizioni.
- Il calendario può avere anche aperture straordinarie fuori ricorrenza.
- La ricorrenza è configurabile: giorni della settimana, intervallo (ogni 1, 2, N settimane), data di inizio, data di fine, orario.
- Chi prenota vede il calendario con gli slot disponibili dentro gli intervalli aperti.
- **Fuori dai giorni e dagli orari di apertura non si può prenotare nulla**: il “magazzino è chiuso”. Il blocco è lato server, non solo lato UI.
- Il calendario mostra solo gli appuntamenti disponibili nei **prossimi 10 giorni**. Quelli oltre i 10 giorni restano **invisibili**.
- Prenotazione consentita **fino a 5 minuti prima** dell’inizio dello slot.
- Slot da **5 minuti**.
- Slot **non esclusivi**, ma con **tetto soft di 3 prenotazioni per slot**, configurabile dall’admin. Se lo slot è pieno, il sistema propone lo slot precedente o successivo.
- Lo staff può forzare una prenotazione oltre il tetto soft, con motivazione.
- Una sola prenotazione attiva per assistito/ciclo.
- Se l’utente riprenota, il sistema **annulla la vecchia e attiva la nuova in un’unica operazione**, mostrando un messaggio di conferma; la vecchia resta nello storico.
- La conferma di prenotazione/riprenotazione è **in UI + email** (se l’email è presente), così l’utente può riaccedere facilmente.
- Prenotazioni visibili **solo allo staff**. La pagina pubblica mostra solo slot, capienza residua e la propria prenotazione.
- Due canali di prenotazione:
  - **volontario autenticato** dall’app;
  - **link pubblico unico, sempre lo stesso**, inviato via WhatsApp ogni 15 giorni.
- Il link porta al calendario delle prenotazioni; non è personale.
- Primo accesso dal link: l’utente inserisce l’email; le volte successive viene riconosciuto con cookie/sessione e, se il cookie è perso, reinserisce l’email.
- Se l’email non è censita:
  - **non bloccare**;
  - crea un volontario con stato `da_verificare`;
  - collega la prenotazione a quel volontario;
  - invia una email all’admin per gestire/verificare il nuovo volontario;
  - invia conferma all’utente.
- Se l’email è già censita, usa il volontario esistente.
- Se il manager cambia il calendario, le prenotazioni esistenti restano valide salvo annullamento esplicito.

**Da confermare**

- La cadenza dei 16 giorni resta un vincolo per la prenotazione, o è solo una data suggerita?
- Martedì/Giovedì: gruppi fissi o scelta libera?
- L’invio WhatsApp è manuale (pulsante “Copia link” / “Apri WhatsApp”) o automatico via API WhatsApp Business?
- Indirizzo email dell’admin che riceve le notifiche dei nuovi volontari.
- Motivi di “non consegnato ufficiale”.
- Cause di terminazione.
- Retention dei documenti.

---

## 4. Ruoli e permessi

| Azione | Admin | Coordinatore | Volontario famiglia | Volontario distribuzione | Pubblico |
|---|---|---|---|---|---|
| Anagrafica assistiti | CRUD | CRUD | Solo assegnati, lettura | No | No |
| Contatti/nucleo | CRUD | CRUD | Solo assegnati | No | No |
| Richieste e chiusura | Sì | Sì | Lettura assegnati | No | No |
| Volontari/assegnazioni | CRUD | CRUD | No | No | No |
| Calendario/turni | CRUD | CRUD | Lettura | Solo turno corrente | No |
| Prenotazioni | CRUD | CRUD | Creare/annullare assegnati | Lettura turno | Solo link pubblico |
| Check-in | Sì | Sì | No | Sì, solo turno corrente | No |
| Documenti | CRUD | CRUD | Carica/vede assegnati | No | No |
| Statistiche | Tutte | Tutte | Solo assegnati | Contatori turno | No |
| Magazzino | CRUD | CRUD | No | No | No |
| Utenti/impostazioni | Sì | No | No | No | No |

Regola: il ruolo **Volontario distribuzione** vede solo il turno corrente e può solo registrare l’esito. Nessuna modifica all’anagrafica.

---

## 5. API e flussi

### 5.1 Endpoint Directus standard

- `/items/Assistiti`
- `/items/Contatti`
- `/items/RichiesteAssistenza`
- `/items/Volontari`
- `/items/AssegnazioniVolontari`
- `/items/CicliDistribuzione`
- `/items/Turni`
- `/items/Prenotazioni`
- `/items/Consegne`
- `/items/Documenti`
- `/items/Visite`
- `/files` e `/assets`

### 5.2 Endpoint custom `/banco-api`

| Metodo | Endpoint | Scopo |
|---|---|---|
| POST | `/banco-api/bookings` | Prenotazione autenticata; sostituisce l’attiva |
| DELETE | `/banco-api/bookings/:id` | Annullamento |
| POST | `/banco-api/checkin` | Check-in idempotente |
| POST | `/banco-api/turni/:id/close` | Chiusura turno |
| GET | `/banco-api/calendar/slots` | Slot generati da ricorrenza + eccezioni |
| GET | `/banco-api/public/:slug/slots` | Slot per link pubblico unico (prossimi 10 giorni) |
| POST | `/banco-api/public/:slug/bookings` | Prenotazione da link pubblico; sostituisce l’attiva |
| DELETE | `/banco-api/public/:slug/bookings/:id` | Annullamento da link pubblico |
| GET | `/banco-api/stats/...` | Statistiche aggregate |
| GET | `/banco-api/health` | Health check |

### 5.3 Flusso distribuzione

1. Volontario distribuzione accede.
2. Vede solo il turno di oggi.
3. Lista prenotati, non prenotati, già registrati.
4. Tocca “Consegnato” o “Non venuto”.
5. Se consegnato, indica chi ha ritirato.
6. Se non venuto, indica il motivo.
7. A fine turno chiude il turno con riepilogo.
8. Ogni azione è registrata in `Eventi`.

### 5.4 Flusso prenotazione

1. Il volontario autenticato prenota dall’app; il volontario non ancora autenticato usa il **link pubblico unico** ricevuto su WhatsApp.
2. Il calendario mostra solo i giorni di apertura nei **prossimi 10 giorni** e gli slot di 5 minuti. Quelli oltre i 10 giorni restano invisibili.
3. Si può prenotare **fino a 5 minuti prima** dell’inizio dello slot.
4. Gli slot **non sono esclusivi**, ma hanno un **tetto soft di 3 prenotazioni** (configurabile dall’admin).
5. Se lo slot è pieno, il sistema propone lo slot precedente o successivo.
6. Il server verifica:
   - assistito attivo;
   - giorno di apertura valido;
   - slot dentro l’intervallo;
   - finestra dei 10 giorni;
   - tetto soft dello slot;
   - eventuale regola “una prenotazione attiva per ciclo”.
7. Se esiste già una prenotazione attiva, il server la annulla e crea la nuova in una sola transazione:
   - vecchia → `annullata` con motivo `riprenotazione`;
   - nuova → `attiva`;
   - messaggio: “La prenotazione precedente è stata cancellata e la nuova è attiva”.
8. Il coordinatore e la distribuzione vedono “chi deve arrivare”, con conteggio per slot.
9. Lo staff può forzare una prenotazione oltre il tetto soft, con nota.
10. Se l’email non è censita, il server crea un volontario `da_verificare`, collega la prenotazione e invia una email all’admin.

### 5.5 Statistiche

- prossimo turno: prenotati, distribuzione per slot, non prenotati;
- assistiti attivi/sospesi/terminati;
- ultimo ritiro e giorni trascorsi;
- assenze consecutive;
- “da ricontattare”;
- motivi di mancata consegna;
- documenti scaduti;
- export Excel/CSV.

### 5.6 Canale WhatsApp e link pubblico

- Lo staff invia su WhatsApp, **ogni 15 giorni**, lo **stesso link pubblico** al calendario delle prenotazioni.
- MVP: pulsante **“Copia link”** e pulsante **“Apri WhatsApp”** con messaggio precompilato (`https://wa.me/<numero>?text=...`). Nessuna API WhatsApp automatica.
- Fase successiva opzionale: integrazione WhatsApp Business API, solo se serve automatizzare l’invio.
- Il link è unico per il banco, revocabile/rigenerabile dall’admin. Non è personale.
- Primo accesso:
  - l’utente apre il link;
  - inserisce la propria email;
  - se l’email è censita, viene associata al volontario;
  - se non è censita, viene creato un volontario `da_verificare` e l’admin riceve una email.
- Accessi successivi:
  - cookie di sessione/httpOnly;
  - se il cookie è perso, reinserisce l’email.
- Dopo la prenotazione, conferma in UI + email con il link per riaccedere.
- Nessun nome di altri volontari o assistiti è visibile dal link.

---

## 6. Struttura del repository

```text
/home/ubuntu/banco/
├── AGENTS.md
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── CHANGELOG.md
├── package.json
├── quasar.config.js
├── .env.example
├── docker-compose.yml
├── docker-compose.prod.yml
├── directus/
│   ├── snapshot.yaml
│   ├── bootstrap/
│   │   ├── collections.mjs
│   │   ├── permissions.mjs
│   │   └── seed.mjs
│   ├── migrations/
│   └── extensions/
│       └── banco-api/
├── src/
│   ├── boot/
│   ├── components/
│   ├── pages/
│   ├── router/
│   ├── services/
│   ├── stores/
│   ├── usecases/
│   ├── state-machines/
│   └── utils/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── scripts/
│   ├── import-excel.mjs
│   ├── seed-dev.mjs
│   ├── backup.sh
│   ├── restore.sh
│   └── smoke-prod.sh
├── docs/
│   ├── plan.md
│   ├── architecture.md
│   ├── data-model.md
│   ├── permissions.md
│   ├── api.md
│   ├── testing.md
│   ├── deployment.md
│   ├── operations.md
│   ├── gdpr.md
│   ├── adoption.md
│   ├── migration.md
│   ├── adr/
│   └── agents/
└── .github/
    └── workflows/
        ├── ci.yml
        ├── e2e.yml
        └── security.yml
```

---

## 7. Team di agenti

### 7.1 Gerarchia

```text
Umano (Product Owner + Production Operator)
   │
Project Manager (orchestratore)
   ├── Architect
   ├── Backend Directus
   ├── Frontend Quasar
   ├── QA / Test
   ├── Security & Privacy
   ├── DevOps / Release
   └── Data Migration
```

L’umano:

- approva scope e priorità;
- risponde alle domande di dominio;
- esegue il deploy in produzione;
- gestisce i dati reali;
- firma il go-live.

Il Project Manager:

- spezza il lavoro in task;
- assegna gli agenti;
- tiene il backlog;
- verifica i criteri di accettazione;
- non scrive codice.

L’Architect:

- decide struttura dati, API, pattern;
- scrive ADR;
- rivede le PR critiche;
- ha l’ultima parola tecnica.

### 7.2 Agenti

#### `project-manager`

**Missione:** trasformare gli obiettivi in task piccoli, ordinati e verificabili.

**Responsabilità:**

- backlog e milestone;
- task packet;
- dipendenze;
- stato avanzamento;
- Definition of Ready/Done;
- report settimanale;
- escalation all’umano.

**Non fa:** codice, deploy, modifiche al DB.

**Output:** issue, task packet, verbali, report.

#### `architect`

**Missione:** garantire coerenza tra modello dati, API, permessi e UI.

**Responsabilità:**

- `docs/architecture.md`;
- `docs/data-model.md`;
- `docs/adr/`;
- contratti API;
- review delle scelte critiche;
- linee guida per backend/frontend.

**Output:** ADR, diagrammi, specifiche, review.

#### `backend-directus`

**Missione:** realizzare collezioni, permessi, estensione e query.

**Responsabilità:**

- collezioni/campi/relazioni;
- policy e permessi;
- `directus/extensions/banco-api`;
- snapshot e bootstrap;
- migrazioni SQL;
- test di integrazione backend.

**Aree:** `directus/`, `tests/integration/`, `docs/api.md`.

**Non fa:** UI Quasar.

#### `frontend-quasar`

**Missione:** realizzare l’interfaccia quotidiana.

**Responsabilità:**

- pagine e componenti;
- store Pinia;
- use case;
- state machine;
- servizi Axios;
- accessibilità e mobile-first.

**Aree:** `src/`, `tests/unit/` per la parte UI.

**Non fa:** modificare schema/permessi Directus.

#### `qa-engineer`

**Missione:** impedire che i bug arrivino in produzione.

**Responsabilità:**

- piano test;
- unit/integration/E2E;
- fixture e seed;
- test di permesso;
- bug report;
- verifica regressioni.

**Aree:** `tests/`, `docs/testing.md`.

**Gate:** nessuna PR critica senza test.

#### `security-privacy`

**Missione:** proteggere dati sensibili e accessi.

**Responsabilità:**

- threat model;
- matrice permessi;
- GDPR e retention;
- link pubblico unico e revocabile;
- file privati;
- segreti;
- review di sicurezza.

**Aree:** `docs/security.md`, `docs/gdpr.md`.

**Gate:** E1, E7, E8, E10.

#### `devops-release`

**Missione:** rendere il progetto facile da avviare, testare e portare in produzione.

**Responsabilità:**

- Docker Compose dev/prod;
- CI;
- script backup/restore;
- smoke test;
- documentazione deploy;
- release bundle.

**Aree:** `docker-compose*.yml`, `.github/workflows/`, `scripts/`, `docs/deployment.md`, `docs/operations.md`.

**Non fa:** deploy in produzione.

#### `data-migration`

**Missione:** importare l’Excel senza perdere dati.

**Responsabilità:**

- mappatura colonne;
- script import;
- validation report;
- deduplica;
- riconciliazione;
- procedura di cutover.

**Aree:** `scripts/import-excel.mjs`, `docs/migration.md`.

### 7.3 File agenti OpenCode (8 file)

In Build mode vanno creati **8 file** in `.opencode/agents/`, in formato Markdown con frontmatter OpenCode (`description`, `mode: subagent`, `permissions`):

| File | Agente | Ruolo |
|---|---|---|
| `.opencode/agents/project-manager.md` | `project-manager` | Backlog, task, dipendenze, stato, acceptance |
| `.opencode/agents/architect.md` | `architect` | Architettura, modello dati, API, ADR, review |
| `.opencode/agents/backend-directus.md` | `backend-directus` | Collezioni, permessi, estensione, snapshot, migrazioni |
| `.opencode/agents/frontend-quasar.md` | `frontend-quasar` | Pagine, store, use case, state machine, UI |
| `.opencode/agents/qa-engineer.md` | `qa-engineer` | Unit, integration, E2E, permessi, regressioni |
| `.opencode/agents/security-privacy.md` | `security-privacy` | GDPR, token, file, segreti, least privilege |
| `.opencode/agents/devops-release.md` | `devops-release` | Docker, CI, backup/restore, deploy docs, release bundle |
| `.opencode/agents/data-migration.md` | `data-migration` | Import Excel, validazione, deduplica, cutover |

Regole per i file:

- `mode: subagent` per tutti, così il PM/primary li può lanciare.
- Permessi minimi: niente accesso a produzione, niente segreti, niente `git push` su `main`.
- Il corpo del file è il system prompt dell’agente.
- Ogni agente deve leggere `AGENTS.md` e `docs/plan.md`.
- Il PM può avere `mode: primary` se lo si vuole usare come agente principale di coordinamento; gli altri `subagent`.

### 7.4 Regole comuni agli agenti

Ogni agente deve:

1. leggere `AGENTS.md`, `docs/plan.md`, `docs/architecture.md` e il task;
2. lavorare solo nel repo e nelle aree assegnate;
3. non accedere a produzione, dati reali o segreti;
4. non fare commit diretti su `main`;
5. creare branch `feat/<id>-slug` o `fix/<id>-slug`;
6. aggiornare test e documentazione;
7. eseguire lint, unit e build prima della PR;
8. aprire PR piccole e descrittive;
9. fermarsi e chiedere al PM se un requisito è ambiguo;
10. non inventare regole di dominio.

### 7.5 Definition of Ready

Un task è pronto se ha:

- contesto e obiettivo;
- user story;
- criteri di accettazione verificabili;
- campi/permessi/ruoli coinvolti;
- stati UI e messaggi di errore;
- casi di test;
- dipendenze;
- fuori scope;
- agente assegnato.

### 7.6 Definition of Done

Un task è fatto se:

- codice implementato;
- test unit/integration/E2E aggiunti;
- lint e build verdi;
- documentazione aggiornata;
- nessun segreto o dato reale;
- permessi verificati;
- accessibilità di base;
- gestione errori;
- audit per le azioni sensibili;
- PR revisionata;
- changelog aggiornato.

### 7.7 Task packet template

```md
## Task <ID> — <titolo>

**Agente:**
**Epic:**
**Dipendenze:**
**Contesto:**
**Obiettivo:**
**Fuori scope:**
**Aree/file:**
**Criteri di accettazione:**
- [ ] ...
**Test richiesti:**
- unit:
- integration:
- e2e:
**Permessi/ruoli:**
**Rischi:**
**Definition of Done:** vedi AGENTS.md
```

### 7.8 Prompt globale per gli agenti

```text
Sei un agente di sviluppo del progetto BancoDiSolidarieta.

Prima di agire leggi:
- AGENTS.md
- docs/plan.md
- docs/architecture.md
- il task packet assegnato

Regole non negoziabili:
- lavora solo nel repository e nelle aree indicate;
- non accedere a produzione, dati reali o segreti;
- non fare commit su main: usa branch + PR;
- ogni modifica deve avere test e documentazione;
- non inventare regole di dominio: chiedi al Project Manager;
- non introdurre dipendenze senza motivazione;
- mantieni il codice coerente con i pattern di volontari;
- esegui lint, unit test e build prima della PR;
- se il task è ambiguo, fermati e scrivi le domande nel task.

Output atteso:
- branch e PR;
- riepilogo modifiche;
- test eseguiti;
- rischi e punti aperti.
```

### 7.9 Prompt del Project Manager

```text
Sei il Project Manager di BancoDiSolidarieta.

Leggi docs/plan.md e il backlog. Il tuo compito è:
- spezzare gli epic in task da 0.5–2 giorni;
- assegnare ogni task a un solo agente;
- scrivere task packet completi;
- mantenere dipendenze e ordine;
- verificare i criteri di accettazione;
- aggiornare lo stato;
- escalare all’umano le decisioni di dominio.

Non scrivere codice. Non modificare schema o UI.
Ogni venerdì produci un report: fatto, in corso, bloccato, rischi, prossimi passi.
```

### 7.10 Prompt del QA

```text
Sei il QA Engineer di BancoDiSolidarieta.

Per ogni task:
- leggi i criteri di accettazione;
- scrivi i test prima o insieme al codice;
- copri unit, integration ed E2E;
- verifica i permessi per ogni ruolo;
- verifica i casi limite (turno chiuso, capienza piena, link revocato, doppio check-in);
- riporta i bug con passi di riproduzione e severità.

Non dichiarare “fatto” un task senza evidenza dei test.
```

### 7.11 Prompt del Security & Privacy

```text
Sei il Security & Privacy Engineer di BancoDiSolidarieta.

Verifica:
- least privilege per ruolo;
- file privati e link pubblico;
- assenza di segreti nel repo;
- dati personali minimizzati;
- retention e cancellazione;
- audit delle azioni sensibili;
- rate limiting sul link volontario;
- nessun dato reale in sviluppo.

Produci una checklist firmata per E1, E7, E8, E10.
```

### 7.12 Prompt del DevOps/Release

```text
Sei il DevOps/Release Engineer di BancoDiSolidarieta.

Prepara:
- Docker Compose dev e prod;
- immagini pinned;
- healthcheck;
- volumi;
- backup/restore;
- smoke test;
- CI;
- documentazione di deploy e rollback.

Non eseguire deploy in produzione. Consegna un release bundle verificabile dall’umano.
```

---

## 8. Backlog e milestone

### 8.1 Milestone

| Milestone | Contenuto | Exit criteria |
|---|---|---|
| **M0 — Fondamenta** | repo, Docker, Directus, Quasar, CI, seed, docs | `docker compose up` + login + test base |
| **M1 — MVP anagrafica** | assistiti, contatti, richieste, volontari | CRUD completo + permessi + import |
| **M2 — MVP distribuzione** | turni, liste, check-in, conteggi, statistiche base | un turno reale simulato end-to-end |
| **M3 — Prenotazioni** | calendario aperture ricorrenti, slot 5 min, finestra 10 giorni, link pubblico | prenotazione e annullamento testati |
| **M4 — Documenti e visite** | upload, scadenze, GDPR, visite | documenti protetti + alert |
| **M5 — Magazzino** | prodotti, lotti, movimenti, pacco | scarico su consegna + alert scadenze |
| **M6 — Handoff** | hardening, backup, deploy docs, formazione | release bundle + collaudo produzione |

### 8.2 Epic e task MVP

#### E0 — Fondamenta

| ID | Task | Agente |
|---|---|---|
| E0-01 | Repo, README, AGENTS.md, licenza | PM + Architect |
| E0-02 | Docker Compose Postgres + Directus 11 | DevOps |
| E0-03 | Scaffold Quasar + lint + test | Frontend |
| E0-04 | CI base (lint, unit, build) | DevOps |
| E0-05 | Snapshot schema + bootstrap | Backend |
| E0-06 | Seed dati finti | Backend + QA |
| E0-07 | Docs skeleton + ADR-001 | Architect |

#### E1 — Auth e ruoli

| ID | Task | Agente |
|---|---|---|
| E1-01 | Ruoli/policy Directus | Backend + Security |
| E1-02 | Login/logout/refresh Quasar | Frontend |
| E1-03 | Route guard e menu per ruolo | Frontend |
| E1-04 | MFA admin e documentazione | Security + DevOps |
| E1-05 | Test permessi | QA |

#### E2 — Anagrafica

| ID | Task | Agente |
|---|---|---|
| E2-01 | Collezioni Assistiti/Contatti | Backend |
| E2-02 | CRUD assistiti | Frontend |
| E2-03 | Dettaglio assistito a tab | Frontend |
| E2-04 | CRUD contatti | Frontend |
| E2-05 | Ricerca/filtri | Frontend |
| E2-06 | Stati e causa terminazione | Backend + Frontend |
| E2-07 | Import Excel dry-run | Data Migration |
| E2-08 | Test anagrafica | QA |

#### E3 — Richieste

| ID | Task | Agente |
|---|---|---|
| E3-01 | Collezione RichiesteAssistenza | Backend |
| E3-02 | State machine | Frontend + Architect |
| E3-03 | UI richieste | Frontend |
| E3-04 | Storico e audit | Backend |
| E3-05 | Test richieste | QA |

#### E4 — Volontari

| ID | Task | Agente |
|---|---|---|
| E4-01 | Collezione Volontari + user link | Backend |
| E4-02 | Assegnazioni | Backend |
| E4-03 | UI volontari | Frontend |
| E4-04 | Test | QA |

#### E5 — Turni e check-in

| ID | Task | Agente |
|---|---|---|
| E5-01 | Cicli/Turni | Backend |
| E5-02 | Generazione calendario | Backend |
| E5-03 | Lista distribuzione | Frontend |
| E5-04 | Check-in endpoint | Backend |
| E5-05 | UI check-in mobile | Frontend |
| E5-06 | Chiusura turno | Backend + Frontend |
| E5-07 | Conteggi | Backend + Frontend |
| E5-08 | Test | QA |

#### E6 — Statistiche ed export

| ID | Task | Agente |
|---|---|---|
| E6-01 | Query/views statistiche | Backend |
| E6-02 | Dashboard | Frontend |
| E6-03 | Alert “da ricontattare” | Backend + Frontend |
| E6-04 | Export Excel | Frontend |
| E6-05 | Test | QA |

#### E7 — Prenotazioni

| ID | Task | Agente |
|---|---|---|
| E7-01 | Collezioni CalendarioAperture/Eccezioni/LinkPrenotazione/Prenotazioni | Backend |
| E7-02 | Generazione slot da RRULE + eccezioni (singola occorrenza) | Backend |
| E7-03 | Endpoint prenotazione autenticata | Backend |
| E7-04 | Finestra 10 giorni, tetto soft 3 configurabile, suggerimento slot adiacenti | Backend |
| E7-05 | Blocco server-side fuori giorni/orari di apertura | Backend |
| E7-06 | Sostituzione atomica prenotazione + messaggio UI/email | Backend + Frontend |
| E7-07 | Link pubblico unico, sempre lo stesso, revocabile | Backend + Security |
| E7-08 | Primo accesso con email + riconoscimento successivo | Backend + Frontend |
| E7-09 | Email non censita → volontario `da_verificare` + email admin | Backend |
| E7-10 | Pagina link con calendario e slot (solo prossimi 10 giorni) | Frontend |
| E7-11 | Prenotazione da app | Frontend |
| E7-12 | Pulsanti “Copia link” e “Apri WhatsApp” | Frontend |
| E7-13 | Vista staff “chi viene e quando” con conteggio slot | Frontend |
| E7-14 | Email di conferma con link per riaccedere | Backend |
| E7-15 | Promemoria (opzionale) | Backend |
| E7-16 | Test prenotazioni/link/permessi/riprenotazione/fuori orario/10 giorni | QA |

#### E8 — Documenti e visite

| ID | Task | Agente |
|---|---|---|
| E8-01 | Collezione Documenti + file | Backend |
| E8-02 | Upload e verifica | Frontend |
| E8-03 | Scadenze e alert | Backend + Frontend |
| E8-04 | Visite | Backend + Frontend |
| E8-05 | GDPR/retention | Security |
| E8-06 | Test | QA |

#### E9 — Magazzino

| ID | Task | Agente |
|---|---|---|
| E9-01 | Prodotti/Lotti/Movimenti | Backend |
| E9-02 | UI magazzino | Frontend |
| E9-03 | Composizione pacco | Backend |
| E9-04 | Scarico su consegna | Backend |
| E9-05 | Alert scorte/scadenze | Backend + Frontend |
| E9-06 | Test | QA |

#### E10 — Handoff

| ID | Task | Agente |
|---|---|---|
| E10-01 | E2E full | QA |
| E10-02 | Security review | Security |
| E10-03 | Backup/restore drill | DevOps |
| E10-04 | Compose prod + docs | DevOps |
| E10-05 | Smoke test prod | DevOps |
| E10-06 | Manuale volontari | PM |
| E10-07 | Release bundle | DevOps |
| E10-08 | Go-live checklist | PM + umano |

---

## 9. Testing

### 9.1 Livelli

- **Unit:** funzioni pure, state machine, validazioni, calcoli statistiche, link pubblico.
- **Integration:** endpoint `banco-api` con Directus/Postgres di test.
- **E2E:** Playwright su desktop e mobile.
- **Security:** permessi per ruolo, link pubblico, file, rate limit.
- **Accessibility:** label, tastiera, contrasto.
- **Migration:** import Excel con report.
- **Performance:** liste con 500 record, statistiche.

### 9.2 Scenari E2E critici

1. Login volontario distribuzione → vede solo turno corrente → check-in → conteggi.
2. Login coordinatore → crea assistito → assegna volontario → crea turno → prenota.
3. Link pubblico unico → primo accesso con email censita → calendario → prenota slot → annulla.
4. Stesso link pubblico → email non censita → volontario `da_verificare` + email all’admin + prenotazione accettata.
5. Secondo accesso con cookie → riconosciuto senza reinserire email.
6. Appuntamento oltre i 10 giorni → non visibile nel calendario; tentativo diretto → bloccato.
7. Tentativo di prenotare in un giorno/orario non aperto → bloccato lato server.
8. Tre prenotazioni sullo stesso slot da 5 minuti → accettate; la quarta → bloccata con suggerimento slot adiacente.
9. Staff forza la quarta prenotazione sullo stesso slot → accettata con nota.
10. Riprenotazione → vecchia annullata, nuova attiva, messaggio UI + email.
11. Prenotazione a 4 minuti dallo slot → bloccata; a 6 minuti → accettata.
12. Volontario famiglia → vede solo i suoi assistiti.
13. Volontario distribuzione → non può modificare anagrafica.
14. Doppio check-in → idempotenza.
15. Turno chiuso → nessuna nuova prenotazione.
16. Documento → upload → scadenza → alert.
17. Import Excel → report errori → import valido.
18. Statistiche → numeri coerenti con i dati.

### 9.3 CI

- `ci.yml`: lint, unit, build.
- `e2e.yml`: Docker Directus/Postgres, schema apply, seed, Playwright.
- `security.yml`: `npm audit`, secret scan, dipendenze.
- Cache npm e Docker.
- E2E su PR e `main`; se i minuti Free non bastano, E2E completa solo su `main` e pre-release.

---

## 10. Git e project management

### 10.1 Repo

- GitHub Free, repo privato `BancoDiSolidarieta`.
- Branch `main` stabile.
- Branch `feat/`, `fix/`, `docs/`, `chore/`.
- PR obbligatoria.
- Squash merge.
- Conventional Commits.
- Tag SemVer.

### 10.2 Issue e board

- GitHub Issues + Projects Free.
- Label: `epic`, `task`, `bug`, `security`, `blocked`, `needs-human`, `good-first-task`.
- Ogni issue = task packet.
- Ogni PR cita `Closes #<id>`.

### 10.3 Review

- Architect rivede schema, API, state machine.
- QA rivede test.
- Security rivede permessi/file/token.
- PM accetta i criteri.
- Umano approva i cambi di scope e il go-live.

### 10.4 Cadenza

- Daily: PM aggiorna stato.
- Weekly: review + demo.
- Ogni milestone: collaudo e retrospettiva.
- Ogni decisione architetturale: ADR.

---

## 11. Deploy in produzione (solo umano)

### 11.1 Cosa prepara l’agente

- `docker-compose.prod.yml` con immagini pinned.
- `deploy/nginx.conf` e configurazione TLS.
- `.env.prod.example` senza segreti.
- `docs/deployment.md` passo-passo per **IONOS + Docker + nginx**.
- `docs/operations.md` backup/restore/update/rollback.
- `scripts/backup.sh`, `restore.sh`, `smoke-prod.sh`.
- `directus/snapshot.yaml` e bootstrap.
- Checklist go-live.
- Release bundle (tag + artifact).
- Promemoria dominio: da creare su IONOS prima di M6.

### 11.2 Cosa fa l’umano

1. Prepara VPS IONOS, DNS e TLS.
2. Configura nginx come reverse proxy.
3. Copia `.env.prod` e inserisce i segreti.
4. Avvia Docker Compose.
5. Applica schema e bootstrap.
6. Crea admin.
7. Esegue smoke test.
8. Importa i dati reali (se previsto).
9. Configura backup schedulato.
10. Esegue collaudo con 2 cicli in parallelo.
11. Congela Excel.

### 11.3 Backup e restore

- `pg_dump` giornaliero.
- Backup volumi upload.
- Backup configurazione Directus.
- Copia off-site cifrata.
- Test di restore trimestrale.
- Documentazione di rollback.

### 11.4 Sicurezza produzione

- HTTPS.
- MFA admin.
- Directus Studio non esposto a tutti.
- Rate limiting sul link volontario.
- File privati.
- Log e monitoraggio.
- Aggiornamenti pinned e testati.

---

## 12. GDPR e dati sensibili

- Dati minimizzati.
- Base giuridica e informativa.
- Accesso per ruolo.
- File privati con URL firmati.
- Link pubblico unico, opaco e revocabile.
- Retention documenti e assistiti terminati.
- Audit delle azioni.
- Backup cifrati.
- Nessun dato reale in sviluppo.
- Procedura per richiesta accesso/cancellazione.

---

## 13. Rischi e mitigazioni

| Rischio | Impatto | Mitigazione |
|---|---|---|
| Agenti che inventano regole | Alto | Task packet, ADR, review umana |
| Scope creep | Alto | MVP gate, fuori scope scritto |
| Dati Excel sporchi | Medio | Import dry-run e report |
| Licenza Directus | Medio | Directus 11 pinned, schema portabile |
| CI lenta o instabile | Medio | Cache, E2E selettive, retry, CI locale |
| Perdita segreti | Alto | `.env.example`, secret scan, no prod |
| Deploy errato | Alto | Release bundle, checklist, smoke test |
| Bus factor | Medio | Docs, ADR, test, backup |
| UI troppo complessa | Alto | Test con volontari, mobile-first |
| Connettività scarsa | Medio | PWA, cache, offline in fase 2 |

---

## 14. Prossimi passi

1. Approvare questo piano.
2. Confermare:
   - repo pubblico `prinapo/BancoDiSolidarieta` (account già indicato);
   - licenza MIT per il codice;
   - VPS **IONOS** con Docker + nginx, gestita solo dall’umano;
   - dominio **da creare più avanti** (promemoria a M0, M3, M6);
   - chi esegue il deploy;
   - regole di dominio ancora aperte (16 giorni, Martedì/Giovedì, WhatsApp manuale/automatico, cause).
3. Passare in modalità implementazione.
4. Creare repo pubblico e milestone M0.
5. Creare gli 8 file agente in `.opencode/agents/`.
6. Avviare gli agenti su E0.

### Decisioni confermate

- Repo pubblico `prinapo/BancoDiSolidarieta`, licenza MIT.
- Provider produzione **IONOS**, VPS separata, Docker + nginx.
- Dominio **da creare più avanti**; promemoria a M0, M3 e M6.
- Single-tenant: ogni banco ha la sua VPS, Docker + nginx, e il suo database.
- Prenotazione da app per volontari autenticati + **link pubblico unico** per tutti, sempre lo stesso, inviato via WhatsApp ogni 15 giorni.
- Primo accesso con email; accessi successivi riconosciuti con cookie/sessione.
- Email non censita: **non bloccare**, crea volontario `da_verificare`, collega la prenotazione e invia email all’admin.
- Prenotazioni visibili solo allo staff.
- Slot da 5 minuti, non esclusivi, con tetto soft di **3 prenotazioni per slot configurabile dall’admin** e suggerimento slot adiacenti.
- Calendario visibile solo per gli appuntamenti nei **prossimi 10 giorni**; quelli oltre restano invisibili.
- Prenotabile fino a **5 minuti prima** dell’inizio dello slot.
- Calendario interno con ricorrenza in stile meeting: giorni, intervallo, data di inizio/fine, eccezioni per singola occorrenza.
- **Fuori dai giorni/orari di apertura non si prenota**: blocco server-side.
- Una prenotazione attiva per assistito/ciclo; riprenotazione = annullamento vecchia + attivazione nuova in un’unica operazione, con messaggio UI + email.
- Fuso `Europe/Rome`.

### Ancora da confermare

- Dominio definitivo e dati di accesso della VPS IONOS (quando pronti).
- Email dell’admin che riceve le notifiche dei nuovi volontari.
- Se l’invio WhatsApp è manuale (pulsante) o automatico via API WhatsApp Business.
- Se la cadenza dei 16 giorni deve bloccare o solo suggerire.

---

## 15. Promemoria dominio

Il dominio non è ancora stato creato. Va ricordato:

- a **M0**, quando si prepara il README e la configurazione;
- a **M3**, quando si testa il link WhatsApp;
- a **M6**, prima del deploy in produzione su IONOS.

---

## 16. Regola finale

**L’agente sviluppa e testa solo in locale/dev. La produzione è un handoff documentato, eseguito dall’umano. Nessun dato reale, nessun segreto, nessun deploy automatico.**
