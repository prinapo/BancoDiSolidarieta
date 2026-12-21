# Backend Directus — prototipo

Questo documento descrive schema, seed ed estensione endpoint del prototipo.
Tutti i dati sono finti e vivono solo nell'ambiente locale.

## Avvio

```bash
docker compose up -d
node scripts/bootstrap.mjs        # schema Directus, idempotente
node scripts/bootstrap-roles.mjs  # ruoli/policy Volontario, Manager, Admin
node scripts/seed.mjs             # dati demo, idempotente
```

- Directus: <http://127.0.0.1:8057>
- PostgreSQL: `127.0.0.1:5433`
- Credenziali: lette da `.env` (mai committato).

### Nota sull'email admin

Directus valida l'email con Joi e rifiuta TLD riservati come `.local` e
`.example`. Per questo `.env` usa un indirizzo valido per il login, ad esempio
`ADMIN_EMAIL=admin@example.org`. Se il database viene creato da zero con
`docker compose up -d`, Directus crea l'admin da `ADMIN_EMAIL`/`ADMIN_PASSWORD`.

Se il database esiste già ma non ha un admin (è il caso in cui il bootstrap
iniziale è fallito per un'email non valida), creare l'utente una volta:

```bash
# recupera l'id del ruolo Administrator
docker compose exec -T db psql -U banco -d banco \
  -Atc "select id from directus_policies where admin_access = true limit 1;"

docker compose exec -T directus npx directus users create \
  --email "$ADMIN_EMAIL" --password "$ADMIN_PASSWORD" --role <ID_RUOLO>
```

## Script

### `scripts/bootstrap.mjs`

Crea collezioni, campi e relazioni via API Directus usando le credenziali
admin di `.env`. È idempotente: se una collezione/campo/relazione esiste già,
la salta.

Collezioni create:

| Collezione | Campi principali |
|---|---|
| `assistiti` | `id`, `codice` (unique), `nome_referente`, `tipo`, `stato`, `indirizzo`, `telefono`, `note` |
| `volontari` | `id`, `nome`, `cognome`, `email` (opzionale, non unica), `telefono`, `stato`, `note`, `user_id` |
| `assegnazioni` | `id`, `volontario`, `assistito`, `ruolo` |
| `calendario_aperture` | `id`, `nome`, `giorni_settimana`, `intervallo_settimane`, `data_inizio`, `data_fine`, `ora_inizio`, `ora_fine`, `slot_minuti`, `max_per_slot`, `attivo` |
| `eccezioni_calendario` | `id`, `calendario`, `data_originale`, `tipo`, `nuova_data`, `nuova_ora_inizio`, `nuova_ora_fine`, `note` |
| `prenotazioni` | `id`, `assistito` (nullable), `volontario`, `data`, `ora_inizio`, `ora_fine`, `email_inserita`, `stato`, `canale`, `note`, `sostituisce`, `date_created` |
| `consegne` | `id`, `prenotazione`, `assistito` (nullable), `data`, `esito`, `motivo`, `operatore`, `ritirato_da`, `delegato`, `note` |
| `notifiche_email` | `id`, `destinatario`, `oggetto`, `corpo`, `stato`, `date_created` |
| `eventi_calendario` | `id`, `titolo`, `tipo`, `data`, `ora_inizio`, `ora_fine`, `colore`, `luogo`, `descrizione`, `attivo` |
| `iscrizioni_eventi` | `id`, `evento`, `email`, `nome`, `note`, `date_created` |
| `impostazioni` | `id`, `chiave` (unique), `valore` |

Relazioni: `assegnazioni.volontario`, `assegnazioni.assistito`,
`eccezioni_calendario.calendario`, `prenotazioni.assistito`,
`prenotazioni.volontario`, `prenotazioni.sostituisce` (self),
`consegne.prenotazione`, `consegne.assistito`, `volontari.user_id`.

### `scripts/bootstrap-roles.mjs`

Crea/aggiorna in modo idempotente ruoli, policy e collegamenti dei tre livelli
applicativi. Non assegna i ruoli a nessun utente.

| Livello | Ruolo | Policy |
|---|---|---|
| `volontario` | `Volontario` | `Volontario` |
| `manager` | `Manager` | `Manager` |
| `admin` | `Admin` | `Admin` |

Tutte e tre le policy hanno `admin_access = false` e `app_access = false`:
non possono accedere a Directus Studio. Il ruolo Directus `Administrator`
resta invariato (`admin_access = true`) e vale come livello `admin`.

Per ogni policy crea il permesso di sola lettura del proprio utente su
`directus_users`:

- azione `read`;
- filtro `{ "id": { "_eq": "$CURRENT_USER" } }`;
- campi `id,first_name,last_name,email,role,status`.

Uso:

```bash
node scripts/bootstrap-roles.mjs                 # usa ADMIN_EMAIL/ADMIN_PASSWORD da .env
DIRECTUS_TOKEN=... node scripts/bootstrap-roles.mjs
```

Lo script stampa gli ID di ruoli e policy e può essere rieseguito senza
duplicati. Va eseguito una volta per ambiente dopo `docker compose up -d`.

### `scripts/seed.mjs`

Inserisce/aggiorna solo dati finti italiani, in modo idempotente:

- 12 assistiti `FAM-001`…`FAM-012` (singoli/famiglie, stati misti);
- 6 volontari, 5 attivi e 1 `da_verificare`, tutti `@example.org`;
- 9 assegnazioni volontario → assistito;
- calendario “Apertura ordinaria”: ogni 2 settimane, martedì e mercoledì,
  09:00–10:30, slot da 3 minuti, massimo 3 per slot, `data_inizio` = lunedì
  della settimana corrente, `data_fine` nulla;
- una eccezione `cancellata` su una occorrenza regolare futura;
- 6 prenotazioni attive su date future entro 10 giorni;
- 2 consegne storiche;
- impostazioni `giorni_visibilita=10`, `admin_email=admin@banco.local`,
  `link_pubblico_slug=banco-demo`.

**Nota demo.** Con una ricorrenza quindicinale ancorata alla settimana corrente,
le prossime aperture regolari possono cadere oltre i 10 giorni (ad esempio se il
seed viene eseguito di giovedì). Per rendere subito provabile il flusso, il seed
aggiunge due eccezioni `straordinaria` (martedì e mercoledì successivi) quando
non ci sono aperture regolari nella finestra. Le prenotazioni demo usano quelle
date. È un accorgimento del seed, non una modifica alle regole del calendario.

## Estensione `directus/extensions/banco-api`

- `package.json` dichiara un'estensione endpoint Directus 11.
- Il nome pacchetto è `banco-api`, quindi il router è montato su `/banco-api`.
- `src/index.js` registra le route e un middleware che calcola il **livello
  applicativo** di ogni richiesta autenticata (`volontario`, `manager`,
  `admin`).
- `src/shared.js` espone `resolveUserLevel(context, schema, userId)` e
  `requireLevel(req, res, minimo)`. Il livello si ricava dal ruolo Directus e
  dalle policy collegate via `directus_access`: ruolo `Admin` o policy con
  `admin_access = true` (es. `Administrator`) → `admin`; ruolo `Manager` →
  `manager`; tutto il resto → `volontario`.
- Gli endpoint pubblici usano `ItemsService` con accountability admin e
  validano tutto lato server.
- Gli endpoint staff richiedono il livello minimo indicato in
  [`docs/api.md`](./api.md): senza token `401`, livello insufficiente `403`
  `{ "message": "Permessi insufficienti." }`.
- Le email non vengono inviate: ogni notifica viene registrata in
  `notifiche_email` con stato `simulata`.

Dopo una modifica all'estensione:

```bash
docker compose restart directus
```

## Endpoint

Base URL locale: `http://127.0.0.1:8057`

### Pubblici

| Metodo | Endpoint | Note |
|---|---|---|
| GET | `/banco-api/public/info` | Nome banco e luogo di ritiro dalle impostazioni (solo due campi) |
| GET | `/banco-api/public/slots?email=` | Giorni/slot nei prossimi 10 giorni; volontario e prenotazione esistente se l'email è nota |
| POST | `/banco-api/public/bookings` | Crea o sostituisce una prenotazione |
| POST | `/banco-api/public/bookings/cancel` | Annulla una prenotazione |

Esempio prenotazione:

```bash
curl -sS -X POST http://127.0.0.1:8057/banco-api/public/bookings \
  -H 'Content-Type: application/json' \
  -d '{"email":"mario.rossi@example.org","codice_assistito":"FAM-001","date":"2026-12-08","time":"09:05"}'
```

Risposte: `201` creata, `200` riprenotazione (la precedente viene annullata),
`400` dati non validi, `409` slot pieno/fuori orario/fuori finestra.

Regole applicate:

- solo giorni e orari di apertura (ricorrenza + eccezioni);
- finestra di visibilità configurabile (`giorni_visibilita`, default 10);
- prenotazione consentita fino a 5 minuti prima dello slot;
- slot da 3 minuti, capienza `max_per_slot` (default 3);
- una sola prenotazione attiva per assistito: la nuova annulla la precedente;
- email sconosciuta → volontario `da_verificare` + notifica simulata all'admin;
- assistito non attivo → `409`;
- per un volontario noto con assegnazioni, l'assistito deve essere assegnato se il codice è indicato;
- senza codice famiglia la prenotazione nasce `da_associare` e va associata dalla Distribuzione prima del check-in;
- il check-in può registrare `ritirato_da` e `delegato`.

### Staff

Richiedono `Authorization: Bearer <access_token>` e il livello minimo
(`volontario < manager < admin`). Matrice completa e contratti in
[`docs/api.md`](./api.md).

| Metodo | Endpoint | Livello |
|---|---|---|
| GET | `/banco-api/staff/me` | volontario |
| GET | `/banco-api/staff/overview` | admin |
| GET | `/banco-api/staff/distribution` | manager |
| POST | `/banco-api/staff/checkin` | manager |
| POST | `/banco-api/staff/checkin/undo` | manager |
| POST | `/banco-api/staff/walkin` | manager |
| POST | `/banco-api/staff/bookings/:id/associate` | manager |
| POST | `/banco-api/staff/bookings/:id/cancel` | manager |
| POST | `/banco-api/staff/bookings/:id/message` | manager |
| GET | `/banco-api/staff/assistiti` | manager |
| POST | `/banco-api/staff/assistiti` | manager |
| PATCH | `/banco-api/staff/assistiti/:id` | manager |
| DELETE | `/banco-api/staff/assistiti/:id` | admin |
| GET | `/banco-api/staff/assistiti/:id/history` | manager |
| GET | `/banco-api/staff/calendar` | admin |
| POST/PATCH | `/banco-api/staff/calendar/aperture` | admin |
| POST/PATCH/DELETE | `/banco-api/staff/calendar/exceptions` | admin |
| GET | `/banco-api/staff/stats` | admin |
| GET | `/banco-api/staff/volunteers` | manager |
| POST | `/banco-api/staff/volunteers` | manager |
| PATCH | `/banco-api/staff/volunteers/:id` | manager |
| POST | `/banco-api/staff/volunteers/:id/unlink-account` | manager |
| DELETE | `/banco-api/staff/volunteers/:id` | admin |
| GET/POST/DELETE | `/banco-api/staff/assignments` | manager |
| GET/POST | `/banco-api/staff/users` | admin |
| POST | `/banco-api/staff/users/:id/temp-password` | admin |
| PATCH | `/banco-api/staff/users/:id/level` | admin |
| * | `/banco-api/staff/events*` | admin |
| * | `/banco-api/dev/sync/*` | admin, solo con `DEV_SYNC_ENABLED=true` |

Esempio:

```bash
TOKEN=$(curl -sS -X POST http://127.0.0.1:8057/auth/login \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}" \
  | jq -r '.data.access_token')

curl -sS -H "Authorization: Bearer $TOKEN" \
  'http://127.0.0.1:8057/banco-api/staff/overview'
```

Manager e admin possono creare una famiglia con `POST /banco-api/staff/assistiti`
e modificarne l'anagrafica con `PATCH /banco-api/staff/assistiti/:id`; il codice
e il flag `ufficiale` restano non modificabili in modifica. L'eliminazione è
riservata all'admin.

Il check-in crea una `consegna` per famiglia (una riga per famiglia in
Distribuzione), aggiorna la prenotazione a `ritirata`/`non_ritirata` quando
tutte le famiglie hanno un esito, annulla eventuali prenotazioni attive
duplicate della stessa famiglia nella stessa data e, se ripetuto, restituisce la consegna già
esistente senza duplicati.

La consegna senza prenotazione (`POST /staff/walkin`) crea una prenotazione
tecnica con `canale = staff`, `email_inserita = walk-in` e stato `ritirata`.
Annullando il check-in (`POST /staff/checkin/undo`) una prenotazione tecnica
viene eliminata insieme alla consegna, così la famiglia torna non prenotata.
Per una prenotazione normale la prenotazione torna invece `attiva` o
`da_associare`.

Le email vengono inviate con `MailService` quando `EMAIL_TRANSPORT=smtp` e
`EMAIL_FROM` sono configurati; altrimenti restano simulate. Ogni tentativo è
registrato in `notifiche_email` con stato `simulata`, `inviata` o `errore`.

Oggetti e corpi sono configurabili dalla pagina **Impostazioni** (collezione
`impostazioni`, righe `email_<chiave>_oggetto` e `email_<chiave>_corpo`).
Le email di conferma e annullamento di prenotazioni ed eventi allegano un
invito iCalendar (`.ics`, `text/calendar`): la consegna dura 10 minuti, gli
eventi usano la durata completa `ora_inizio`–`ora_fine`. La configurazione
SMTP resta in `.env.prod`.

## Limiti noti del prototipo

- Nessun invio email reale: solo log in `notifiche_email`.
- Nessun rate limiting sul link pubblico.
- La capienza viene verificata prima della transazione: due richieste
  concorrenti sull'ultimo posto potrebbero superare il tetto soft. In produzione
  serve un lock/transazione con controllo di capienza.
- Il link pubblico non valida `link_pubblico_slug`: il router è già unico per
  istanza.
- Il login Directus non accetta `admin@banco.local` (TLD riservato); è solo il
  valore della notifica admin nelle impostazioni demo.
- Le prenotazioni demo possono usare aperture straordinarie create dal seed,
  come spiegato sopra.
- I tre ruoli applicativi (`Volontario`, `Manager`, `Admin`) sono creati da
  `scripts/bootstrap-roles.mjs`: nessun utente vi è assegnato automaticamente.
  Gli endpoint staff leggono con accountability admin, ma il livello è sempre
  verificato lato server prima di ogni operazione.

## Verifica rapida

```bash
# schema e seed
node scripts/bootstrap.mjs
node scripts/seed.mjs

# pubblico
curl -sS 'http://127.0.0.1:8057/banco-api/public/slots?email=mario.rossi@example.org' | jq .

# staff senza token → 401
curl -sS -o /dev/null -w '%{http_code}\n' \
  'http://127.0.0.1:8057/banco-api/staff/overview'
```

## File

```text
directus/extensions/banco-api/package.json
directus/extensions/banco-api/src/index.js
directus/extensions/banco-api/src/shared.js
directus/extensions/banco-api/src/routes/*.js
scripts/bootstrap.mjs
scripts/bootstrap-roles.mjs
scripts/seed.mjs
scripts/lib/directus.mjs
docs/backend.md
```

Gli utenti con ruolo Directus `Administrator` sono gestibili dall'app, ma il
server impedisce di declassare l'ultimo amministratore Directus attivo.
Il livello `admin` assegna il ruolo applicativo `Admin`, non `Administrator`.
