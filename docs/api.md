# API — contratto prototipo

Base URL frontend: `/api` (proxy Vite/nginx → Directus).

## Autenticazione staff

`POST /api/auth/login` con `{ email, password }` → `{ data: { access_token, user } }`.
Le chiamate staff usano `Authorization: Bearer <access_token>`.

## Endpoint pubblici (link unico)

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

## Endpoint staff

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
  "date": "2026-12-09",
  "bookings": [
    {
      "id": "uuid",
      "time": "09:00",
      "assistito": { "id": "uuid", "codice": "FAM-001", "nome_referente": "Famiglia Rossi" },
      "volontario": { "email": "mario@example.org" },
      "stato": "attiva"
    }
  ]
}
```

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

### `GET /api/banco-api/staff/assistiti`

Lista assistiti con stato, codice, referente, ultimo ritiro.

### `GET /api/banco-api/staff/calendar`

Calendario aperture + eccezioni.

### `GET /api/banco-api/staff/stats`

Contatori per dashboard.

## Note

- Il link pubblico è unico: `/#/prenota` o `/prenota`.
- Le date sono `Europe/Rome`.
- Gli slot sono da 5 minuti, massimo 3 prenotazioni (configurabile).
- Fuori dagli orari di apertura il server risponde `409`.
