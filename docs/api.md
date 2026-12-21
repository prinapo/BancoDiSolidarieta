# API — contratto prototipo

Base URL frontend: `/api` (proxy Vite/nginx → Directus).

## Autenticazione staff

`POST /api/auth/login` con `{ email, password }` → `{ data: { access_token, refresh_token, user } }`.
Le chiamate staff usano `Authorization: Bearer <access_token>`.

`POST /api/auth/refresh` con `{ refresh_token }` → nuovi `access_token` e
`refresh_token`. Il frontend rinnova automaticamente al primo `401`.

### Livelli applicativi

Ogni utente autenticato ha un livello calcolato lato server da ruolo e policy
Directus (mai dal client):

| Livello | Origine | Può usare |
|---|---|---|
| `volontario` | ruolo/policy `Volontario`, o nessun ruolo staff | solo link pubblico, `/staff/me` e passkey |
| `manager` | ruolo `Manager` | distribuzione, prenotazioni, assistiti, volontari, assegnazioni |
| `admin` | ruolo `Admin`, ruolo `Administrator` o policy con `admin_access=true` | tutta l'app, calendario, utenti, statistiche |

Gerarchia: `volontario < manager < admin`. Ogni endpoint staff richiede il
livello minimo indicato; senza autenticazione risponde `401`, con livello
insufficiente `403 { "message": "Permessi insufficienti." }`.

I tre ruoli applicativi hanno `app_access = false` e `admin_access = false`:
non possono entrare nell'interfaccia Directus. Il ruolo Directus
`Administrator` resta invariato e vale come `admin`.

### `GET /api/banco-api/staff/me`

Disponibile a qualsiasi utente autenticato.

```json
{
  "user": {
    "id": "uuid",
    "email": "mario@example.org",
    "first_name": "Mario",
    "last_name": "Rossi",
    "role": "uuid-ruolo",
    "role_name": "Volontario",
    "status": "active"
  },
  "level": "volontario"
}
```

### Passkey (WebAuthn)

Endpoint in `/api/banco-api/webauthn` (registrazione, login, gestione
dispositivi). Contratto e configurazione in
[`docs/passkeys.md`](./passkeys.md).

## Endpoint pubblici (link unico)

### `GET /api/banco-api/public/info`

Endpoint pubblico senza autenticazione. Restituisce solo le informazioni
pubbliche del banco, lette dalle impostazioni (`nome_banco`, `luogo_ritiro`):

```json
{
  "bankName": "Banco di Solidarietà",
  "pickupLocation": "Via Roma 1, Bologna"
}
```

Campi:

- `bankName`: nome del banco; fallback `Banco di Solidarietà` se mancante;
- `pickupLocation`: luogo di ritiro; fallback `""` se mancante.

Nessun altro dato delle impostazioni viene esposto (niente `admin_email`,
slug, template email o altri campi). La risposta non imposta intestazioni di
cache, come gli altri endpoint pubblici.

### `GET /api/banco-api/public/slots?email=<email>`

Restituisce solo gli appuntamenti nei prossimi **10 giorni**.

```json
{
  "days": [
    {
      "date": "2026-12-09",
      "label": "Martedì 9 dicembre",
      "slots": [
        { "time": "09:00", "end": "09:05", "booked": 2, "max": 3, "available": true }
      ]
    }
  ],
  "volunteer": {
    "id": "uuid",
    "email": "mario@example.org",
    "nome": "Mario",
    "stato": "attivo",
    "assistiti": [{ "id": "uuid", "codice": "FAM-001", "nome_referente": "Famiglia Rossi" }]
  },
  "existing_booking": {
    "id": "uuid",
    "date": "2026-12-09",
    "time": "09:00",
    "assistito": null,
    "stato": "da_associare"
  }
}
```

`volunteer` e `existing_booking` sono `null` se l'email non è nota.

### `POST /api/banco-api/public/bookings`

```json
{
  "email": "mario@example.org",
  "codice_assistito": "FAM-001",  // opzionale: se assente la famiglia sarà associata al ritiro
  "codici_assistiti": ["FAM-001", "FAM-002"], // alternativa per gruppi: una sola prenotazione con più famiglie
  "date": "2026-12-09",
  "time": "09:00"
}
```

Risposte:

- `201` prenotazione creata;
- `200` riprenotazione: la precedente è stata annullata;
- `409` slot pieno / fuori orario / fuori finestra;
- `400` dati non validi.

```json
{
  "message": "Prenotazione attiva. La prenotazione precedente è stata cancellata.",
  "booking": {
    "id": "uuid",
    "date": "2026-12-09",
    "time": "09:00",
    "assistito": null,
    "stato": "da_associare"
  },
  "created_volunteer": false,
  "admin_notified": false
}
```

### `POST /api/banco-api/public/bookings/cancel`

```json
{ "email": "mario@example.org", "booking_id": "uuid" }
```

## Eventi del banco

### `GET /api/banco-api/public/calendar?month=YYYY-MM&email=<email>`

Restituisce i giorni del mese con aperture, slot da 3 minuti ed eventi.
`bookable` indica se lo slot è dentro la finestra di prenotazione; gli eventi
sono allegati al giorno con `iscritti` e `iscritto`.

### `GET /api/banco-api/public/events?email=<email>`

Restituisce gli eventi futuri (fino a 60 giorni), con conteggio iscritti e
`iscritto` per l'email indicata. Non espone i nomi degli altri partecipanti.

### `POST /api/banco-api/public/events/:id/signup`

```json
{ "email": "mario@example.org", "nome": "Mario Rossi" }
```

Idempotente: se l'email è già iscritta restituisce `200` con l'iscrizione
esistente; altrimenti `201`.

### `POST /api/banco-api/public/events/:id/cancel`

```json
{ "email": "mario@example.org" }
```

### `GET /api/banco-api/staff/events`

Lista eventi con `partecipanti` (email e nome) per lo staff. Non è un check-in:
serve solo a sapere chi si è segnato.

### `POST /api/banco-api/staff/events`

```json
{
  "titolo": "Pulizia banco",
  "tipo": "pulizia_banco",
  "data": "2026-12-20",
  "ora_inizio": "15:00",
  "ora_fine": "17:00",
  "colore": "",
  "luogo": "Sede del banco",
  "descrizione": "Pulizia dei locali"
}
```

Tipi: `scarico_camion`, `pulizia_banco`, `altro`.
Se `colore` è vuoto, il client usa il colore del tema per il tipo di evento.
Il colore personalizzato è ammesso solo per `altro`.

## Endpoint staff

Richiedono `Authorization: Bearer <access_token>` e il livello minimo indicato
(`volontario < manager < admin`). Senza token `401`, livello insufficiente `403`.

| Metodo | Endpoint | Livello |
|---|---|---|
| GET | `/banco-api/staff/me` | volontario |
| POST | `/banco-api/staff/me/password` | volontario |
| GET | `/banco-api/staff/overview` | admin |
| GET | `/banco-api/staff/distribution?date=YYYY-MM-DD` | manager |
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
| POST | `/banco-api/staff/calendar/aperture` | admin |
| PATCH | `/banco-api/staff/calendar/aperture/:id` | admin |
| POST | `/banco-api/staff/calendar/exceptions` | admin |
| PATCH | `/banco-api/staff/calendar/exceptions/:id` | admin |
| DELETE | `/banco-api/staff/calendar/exceptions/:id` | admin |
| GET | `/banco-api/staff/stats` | admin |
| GET | `/banco-api/staff/volunteers?search=` | manager |
| POST | `/banco-api/staff/volunteers` | manager |
| PATCH | `/banco-api/staff/volunteers/:id` | manager |
| POST | `/banco-api/staff/volunteers/:id/unlink-account` | manager |
| DELETE | `/banco-api/staff/volunteers/:id` | admin |
| GET | `/banco-api/staff/assignments?search=` | manager |
| POST | `/banco-api/staff/assignments` | manager |
| DELETE | `/banco-api/staff/assignments/:id` | manager |
| GET | `/banco-api/staff/users?search=` | admin |
| POST | `/banco-api/staff/users` | admin |
| POST | `/banco-api/staff/users/:id/temp-password` | admin |
| PATCH | `/banco-api/staff/users/:id/level` | admin |
| GET | `/banco-api/staff/settings` | admin |
| PATCH | `/banco-api/staff/settings` | admin |
| POST | `/banco-api/staff/email/test` | admin |
| * | `/banco-api/staff/events*` | admin |
| GET | `/banco-api/dev/sync/status` | admin (solo dev) |
| POST | `/banco-api/dev/sync/download` | admin (solo dev) |
| POST | `/banco-api/dev/sync/import` | admin (solo dev) |
| * | `/banco-api/webauthn/*` | qualsiasi autenticato |

### `GET /api/banco-api/staff/me`

```json
{
  "user": {
    "id": "uuid",
    "email": "mario@example.org",
    "first_name": "Mario",
    "last_name": "Rossi",
    "role": "uuid-ruolo",
    "role_name": "Volontario",
    "status": "active"
  },
  "level": "volontario"
}
```

### `GET /api/banco-api/staff/overview`

```json
{
  "assistiti_attivi": 12,
  "prenotazioni_oggi": 8,
  "prossimo_turno": { "date": "2026-12-09", "booked": 8, "max": 54 },
  "da_ricontattare": 2
}
```

### `GET /api/banco-api/staff/distribution?date=YYYY-MM-DD`

```json
{
  "date": "2026-12-16",
  "cycle": { "dates": ["2026-12-15", "2026-12-16"] },
  "global": {
    "assistiti_attivi": 50,
    "ritirati_ciclo": 40,
    "non_ritira_ciclo": 5,
    "senza_notizie": 5
  },
  "assistiti": [
    {
      "id": "uuid",
      "codice": "96651",
      "nome_referente": "Baldin Sabina",
      "volontari": [{ "id": "uuid", "nome": "Stefano Vayno", "email": "stefano@example.org" }],
      "prenotazione": {
        "id": "uuid",
        "ora_inizio": "19:21",
        "ora_fine": "19:41",
        "stato": "attiva",
        "canale": "link",
        "volontario": { "id": "uuid", "nome": "Stefano Vayno", "email": "stefano@example.org" }
      },
      "duplicati": [
        { "id": "uuid", "ora_inizio": "20:00", "ora_fine": "20:20", "stato": "attiva", "volontario": null }
      ],
      "consegna": { "id": "uuid", "esito": "consegnato", "ritirato_da": "Stefano", "delegato": false },
      "ciclo": { "esito": "consegnato", "mancante": false }
    }
  ],
  "bookings": [
    {
      "id": "uuid",
      "time": "09:00",
      "assistito": { "id": "uuid", "codice": "96651", "nome_referente": "Baldin Sabina" },
      "famiglie": [
        {
          "id": "uuid",
          "codice": "96651",
          "nome_referente": "Baldin Sabina",
          "consegna": { "id": "uuid", "esito": "consegnato", "ritirato_da": "Stefano" }
        }
      ],
      "volontario": { "email": "mario@example.org" },
      "stato": "attiva"
    }
  ]
}
```

`cycle.dates` sono i giorni di apertura consecutivi della stessa consegna
intorno alla data richiesta. `global.senza_notizie` = assistiti attivi −
assistiti con consegna `consegnato` nel ciclo − assistiti con consegna
`non_venuto` nel ciclo (esclusi i consegnati). Ogni famiglia in `famiglie` ha
la propria `consegna`.

`assistiti` elenca tutti gli assistiti attivi (base della pagina Distribuzione):
- `volontari`: volontari collegati da `assegnazioni` più l'eventuale volontario
  della prenotazione principale;
- `prenotazione`: prenotazione non annullata più vecchia per la data, con ora,
  stato e volontario;
- `duplicati`: altre prenotazioni attive della stessa famiglia nella stessa
  data, mostrate come nota sulla riga principale;
- `ciclo.esito` (`consegnato`/`non_venuto`/`null`) e `ciclo.mancante` derivano
  dalle consegne del ciclo; `consegna` è quella della prenotazione principale.

`bookings` resta per compatibilità e contiene le prenotazioni del giorno, incluse
quelle senza famiglia (`da_associare`).

Quando un check-in registra un esito (`consegnato`/`non_venuto`) su una
prenotazione, eventuali altre prenotazioni attive della stessa famiglia nella
stessa data vengono annullate automaticamente con nota di tracciamento.

### `POST /api/banco-api/staff/bookings/:id/associate`

```json
{ "assistito_ids": ["uuid", "uuid"] }
```

Associa una o più famiglie a una prenotazione modificabile (`attiva` o
`da_associare`, senza consegne registrate): imposta `assistito` (prima
famiglia) e `famiglie` (tutte), porta lo stato ad `attiva` e crea le
assegnazioni volontario ↔ famiglia mancanti. Accetta anche il vecchio
`assistito_id` singolo.

- `200 { message, booking, assignment, assignments }`;
- `409` se la prenotazione non è modificabile, ha già consegne o una famiglia
  non è attiva.

### `POST /api/banco-api/staff/checkin`

```json
{
  "booking_id": "uuid",
  "esito": "consegnato",
  "motivo": null,
  "assistito_id": "uuid",
  "ritirato_da": "Figlio delegato",
  "delegato": true
}
```

Senza una famiglia associata il check-in è rifiutato con `409` sia per
`consegnato` sia per `non_venuto`. Con più famiglie sulla prenotazione,
`assistito_id` registra il check-in solo per quella famiglia; senza
`assistito_id` vengono registrate tutte. Lo stato della prenotazione rimane
`attiva` finché qualche famiglia è senza esito, poi diventa `ritirata` (almeno
una consegnata) o `non_ritirata`.

La distribuzione espone `walkin: true` per le prenotazioni tecniche create con
una consegna senza prenotazione.

### `POST /api/banco-api/staff/walkin`

```json
{
  "assistito_id": "uuid",
  "data": "2026-12-09",
  "ritirato_da": "Figlio delegato",
  "delegato": false,
  "note": null
}
```

### `POST /api/banco-api/staff/checkin/undo`

```json
{ "booking_id": "uuid", "assistito_id": "uuid" }
```

`assistito_id` è opzionale: se presente annulla solo la consegna di quella
famiglia e ricalcola lo stato della prenotazione.

Per una prenotazione normale elimina la consegna e riporta la prenotazione ad
`attiva` (o `da_associare`). Per una consegna senza prenotazione elimina anche
la prenotazione tecnica: la famiglia torna non prenotata.

### `GET /api/banco-api/staff/assistiti`

Manager e admin ricevono l'anagrafica completa (inclusi `indirizzo`, `telefono`,
`note`, dati ufficiali e `ufficiale`) più `ultimo_ritiro`,
`giorni_da_ultimo_ritiro` e `da_ricontattare`.

### `POST /api/banco-api/staff/assistiti` (manager/admin)

Crea una famiglia/assistito. `codice` obbligatorio e univoco; `409` su codice o codice fiscale duplicato. Restituisce `201 { assistito }`.

### `PATCH /api/banco-api/staff/assistiti/:id` (manager/admin)

Aggiorna l'anagrafica dell'assistito. Campi ammessi:

`nome_referente`, `tipo`, `stato`, `indirizzo`, `telefono`, `note`,
`codice_fiscale`, `data_nascita`, `luogo_nascita`, `sesso`.

`codice`, `codice_fascicolo` e `ufficiale` non sono modificabili dall'app.
Risponde `409` se il codice fiscale è già usato da un altro assistito.

### `GET /api/banco-api/staff/assistiti/:id/history`

Manager e admin. Storico per la pagina Assistiti:

```json
{
  "prenotazioni": [
    { "id": "uuid", "data": "2026-12-09", "ora_inizio": "09:00", "ora_fine": "09:03", "stato": "attiva", "canale": "link", "note": null }
  ],
  "consegne": [
    { "id": "uuid", "data": "2026-12-09", "esito": "consegnato", "motivo": null, "operatore": "Mario Rossi", "ritirato_da": null, "delegato": false, "note": null }
  ]
}
```

Liste ordinate per data decrescente (max 30 righe).

### `GET /api/banco-api/staff/calendar`

Calendario aperture + eccezioni.

### Scritture calendario (admin)

Sostituiscono le scritture dirette a `/items`:

| Metodo | Endpoint | Body |
|---|---|---|
| POST | `/staff/calendar/aperture` | come `/items/calendario_aperture` |
| PATCH | `/staff/calendar/aperture/:id` | campi parziali |
| POST | `/staff/calendar/exceptions` | come `/items/eccezioni_calendario` |
| PATCH | `/staff/calendar/exceptions/:id` | campi parziali |
| DELETE | `/staff/calendar/exceptions/:id` | — |

Risposte `{ aperture }` / `{ exception }` con `message`; `400` per UUID o campi
non validi, `404` se l'elemento non esiste.

### `GET /api/banco-api/staff/stats`

Contatori per dashboard (solo admin).

### `GET /api/banco-api/staff/volunteers?search=`

`search` filtra nome ed email.

- `admin` e `manager`: anagrafica completa (`id`, `nome`, `cognome`, `email`,
  `telefono`, `stato`, `note`, `user_id`, `user`).

### `POST /api/banco-api/staff/volunteers` (manager/admin)

```json
{ "nome": "Mario Rossi", "email": "mario@example.org", "telefono": "333...", "stato": "attivo", "note": null }
```

`nome` obbligatorio; email valida se presente (duplicata ammessa); `stato` in
`attivo`, `da_verificare`, `sospeso`. `201 { volunteer }`.

`PATCH /staff/volunteers/:id` accetta un sottoinsieme degli stessi campi e
restituisce `{ volunteer }`.

### `POST /api/banco-api/staff/volunteers/:id/unlink-account` (manager/admin)

Elimina l’utente Directus collegato e azzera `user_id`: il volontario resta in
anagrafica. `409` se non c’è un account collegato o se l’account è un
amministratore.

```json
{ "message": "Account scollegato. Il volontario resta in anagrafica.", "volunteer": { "…": "…" } }
```

### `DELETE /api/banco-api/staff/assistiti/:id` (admin)

Elimina una famiglia solo se non ha prenotazioni o consegne collegate (`409`).

### `DELETE /api/banco-api/staff/volunteers/:id` (admin)

Elimina il volontario. Richiede che l’account sia già scollegato (`409`
altrimenti). Le assegnazioni collegate vengono eliminate; le prenotazioni
restano senza volontario.

### `GET/POST/DELETE /api/banco-api/staff/assignments`

```json
GET ?volontario_id=uuid&assistito_id=uuid → { "assignments": [{ "id": "uuid", "volontario": { "id": "uuid", "nome": "Mario", "email": "..." }, "assistito": { "id": "uuid", "codice": "FAM-001", "nome_referente": "Famiglia Rossi" } }] }
POST → { "volontario_id": "uuid", "assistito_id": "uuid" } → 201; 409 se la coppia esiste già
DELETE /staff/assignments/:id → 200 { "message": "Assegnazione eliminata." }
```

### `GET /api/banco-api/staff/users?search=` (admin)

```json
{
  "users": [
    {
      "id": "uuid",
      "email": "mario@example.org",
      "first_name": "Mario",
      "last_name": "Rossi",
      "level": "manager",
      "role_name": "Manager",
      "status": "active",
      "volontario": { "id": "uuid", "nome": "Mario Rossi" }
    }
  ]
}
```

### `POST /api/banco-api/staff/users` (admin)

```json
{
  "volontario_id": "uuid",
  "email": "mario@example.org",
  "first_name": "Mario",
  "last_name": "Rossi",
  "password": "almeno-8-caratteri",
  "level": "manager"
}
```

- email obbligatoria e valida, password minimo 8 caratteri, `level` default
  `volontario`;
- crea un utente Directus attivo con il ruolo del livello;
- se il volontario collegato non ha email, usa quella dell'account anche come email del volontario;
- se `volontario_id` è indicato, verifica che esista e non abbia già `user_id`,
  poi lo collega;
- se nome/cognome mancano e c'è il volontario, li ricava da `nome`;
- `409` se l'email esiste già, `400` per dati non validi;
- `201 { user }` senza campi sensibili.

### `PATCH /api/banco-api/staff/users/:id/level` (admin)

```json
{ "level": "admin" }
```

Livelli ammessi: `volontario`, `manager`, `admin`. Cambia il ruolo Directus:
il livello `admin` assegna il ruolo applicativo `Admin`, non `Administrator`.
`409` se si toglie il ruolo all'ultimo admin applicativo attivo o all'ultimo
amministratore Directus attivo, incluso l'auto-degrado.

## Note

- Il link pubblico è unico: `/#/prenota` o `/prenota`.
- Le date sono `Europe/Rome`.
- Gli slot sono da 3 minuti, massimo 3 prenotazioni (configurabile).
- Fuori dagli orari di apertura il server risponde `409`.


## Impostazioni ed email

### `GET /api/banco-api/staff/settings` (admin)

Restituisce valori correnti, template email e metadati per la pagina Impostazioni:

```json
{
  "settings": {
    "admin_email": "info@bdsgp2.org",
    "giorni_visibilita": "10",
    "nome_banco": "Banco di Solidarietà",
    "luogo_ritiro": "Via Roma 1, Bologna",
    "link_pubblico_slug": "banco-demo",
    "ical_titolo": "Ritiro pacco — {{nome_banco}}",
    "ical_descrizione": "Ritiro per {{famiglie}}"
  },
  "templates": {
    "prenotazione_confermata": { "subject": "…", "body": "…" }
  },
  "schema": { "fields": [], "templates": [] }
}
```

### `PATCH /api/banco-api/staff/settings` (admin)

Body: `{ "settings": { … }, "templates": { "<chiave>": { "subject": "…", "body": "…" } } }`.
Valida email, numeri, slug e segnaposto ammessi (`{{nome_banco}}`, `{{famiglie}}`, …).
Salva nella collezione `impostazioni`.

### `POST /api/banco-api/staff/email/test` (admin)

`{ "to": "info@bdsgp2.org", "include_ical": true }` invia un'email di prova;
con `include_ical` allega un invito `.ics` di esempio.
