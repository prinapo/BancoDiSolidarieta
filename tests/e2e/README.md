# Test E2E — Playwright

Test end-to-end e API del prototipo BancoDiSolidarieta. Girano contro il
prototipo già avviato (default: <https://banco.57.131.50.250.nip.io>), non
avviano Vite o Directus.

## Prerequisiti

- Node.js 20+
- dipendenze installate (`npm install`)
- browser Chromium di Playwright (`npx playwright install chromium`)
- `.env` locale con `ADMIN_EMAIL` e `ADMIN_PASSWORD`, oppure le variabili
  `E2E_STAFF_EMAIL` / `E2E_STAFF_PASSWORD`

Le credenziali **non sono nel repository**. Il file `.env` è ignorato da git.
Per i test demo si usa l'utente staff del prototipo:

| Campo | Valore |
|---|---|
| Email | `admin@example.org` |
| Password | quella impostata in `ADMIN_PASSWORD` nel `.env` locale (non reale) |

Senza `E2E_STAFF_PASSWORD`/`ADMIN_PASSWORD` i test staff e API vengono saltati
con un messaggio esplicito; i test pubblici girano comunque.

## Comandi

```bash
# tutti i test (config dedicata)
npx playwright test --config=playwright.config.js

# solo un file / un test
npx playwright test --config=playwright.config.js tests/e2e/public-booking.spec.js
npx playwright test --config=playwright.config.js -g "check-in"

# con browser visibile
npx playwright test --config=playwright.config.js --headed
```

Report HTML: `playwright-report/index.html`.
Screenshot e trace dei fallimenti: `test-results/`.

## Configurazione

| Variabile | Default | Uso |
|---|---|---|
| `E2E_BASE_URL` | `PUBLIC_URL` del `.env`, altrimenti il prototipo IONOS | URL del frontend |
| `E2E_API_URL` | `<E2E_BASE_URL>/api` | Base URL API |
| `E2E_STAFF_EMAIL` | `ADMIN_EMAIL` del `.env` | login staff |
| `E2E_STAFF_PASSWORD` | `ADMIN_PASSWORD` del `.env` | login staff |

`playwright.config.js` legge il `.env` senza dipendenze aggiuntive; le variabili
già presenti nell'ambiente hanno la precedenza.

## Copertura

- `public-booking.spec.js`
  - `/prenota` carica giorni e slot, con slot pieni disabilitati;
  - prenotazione con email nuova e codice `FAM-008`, conferma, prenotazione
    attiva e annullamento;
  - cleanup automatico se il test si interrompe.
- `staff.spec.js`
  - login, dashboard, reload con sessione persistente;
  - distribuzione con contatori e prenotazioni di un giorno con slot occupati;
  - assistiti con ricerca e dettaglio;
  - calendario con aperture, eccezioni e link pubblico, inclusi i giorni
    settimanali (`Mar, Mer`);
  - statistiche;
  - una regressione sui dati (vedi “Problemi noti”).
- `api.spec.js`
  - login staff e guardia `401`;
  - GET slot (email nota e non nota);
  - POST prenotazione con email nuova (200/201), visibilità e cancel;
  - 409 fuori orario, 409 oltre 10 giorni, 400 dati invalidi;
  - check-in staff, doppio check-in idempotente e distribuzione aggiornata.

## Dati di test

- Solo dati finti: email `e2e.*@example.org`, codici `FAM-00x` del seed demo.
- I test creano e annullano le proprie prenotazioni. Il test di check-in lascia
  una prenotazione demo in stato `ritirata` (non annullabile): è voluto e serve
  a verificare la distribuzione.
- Il test pubblico usa un'email nuova a ogni esecuzione per coprire il caso
  “email non censita”: in demo restano quindi volontari `e2e.*@example.org` e
  notifiche simulate. I test API usano email fisse per non accumularne.
- I test **non** usano dati reali e non vanno eseguiti in produzione.

## Problemi noti rilevati dai test

Questo test deve fallire finché il frontend non viene corretto:

1. **Statistiche — contatori non letti**
   `normalizeStats` non legge la risposta annidata di `GET /staff/stats`
   (`assistiti.per_stato.attivo`, `consegne.per_esito.consegnato`). Restano
   visibili solo “Da ricontattare” e la sezione “Altri indicatori”, senza i
   contatori principali né i grafici “Assistiti per stato” / “Esiti delle
   distribuzioni”.

Il test sui giorni del calendario (`Mar, Mer`) è stato aggiunto come
regressione: il backend restituisce `giorni_settimana: "2,3"` e il frontend
deve interpretarlo, non mostrare “Nessun giorno”.
