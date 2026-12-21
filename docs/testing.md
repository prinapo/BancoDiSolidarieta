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

## Passkey e PWA

Dettagli e comandi in [`docs/passkeys.md`](./passkeys.md). In sintesi:

```bash
E2E_BASE_URL=http://localhost:9030 npx playwright test tests/e2e/passkeys.spec.js
npm run build:dev && npx vite preview --port 9031
E2E_BASE_URL=http://127.0.0.1:9031 npx playwright test tests/e2e/pwa.spec.js
```

## Prenotazione pubblica (E10)

`tests/e2e/public-booking.spec.js` copre il flusso `/prenota` aggiornato:

- header pubblico con nome banco dinamico e accesso staff; menu hamburger e
  drawer condivisi con le pagine staff solo per l'utente staff autenticato
  (nessun menu né drawer per non loggati e volontari), con navigazione alle
  pagine staff e verifica a 360px e desktop;
- modale istruzioni e modale Assistiti: `role="dialog"`,
  `aria-modal`/`aria-labelledby`, focus nel dialogo all'apertura, chiusura con
  Esc/close/“Ho capito” e ritorno del focus al pulsante con Esc;
- primo accesso con campo email e calendario nascosto finché manca l'email;
- email salvata in riga compatta con **Cambia** (persistenza al reload);
- volontario riconosciuto con famiglie, senza famiglie (nessun blocco
  Assistiti) ed email non riconosciuta;
- prenotazione, annullamento e aggiornamento dello slot;
- layout a 360px e 1280px: nessuno scroll orizzontale, contenitore 920px su
  desktop, celle giorno e orari quadrati (larghezza ≈ altezza) e target ≥44px;
- titoli **Data** e **Ora · data** e assenza dei vecchi testi.

I casi evento e volontario con famiglie creano fixture usa-e-getta via API
staff (`E2E_STAFF_EMAIL`/`E2E_STAFF_PASSWORD`, oppure `ADMIN_EMAIL`/
`ADMIN_PASSWORD` dal `.env` locale) e le rimuovono in `finally`. Senza
credenziali staff quei test vengono saltati con un messaggio esplicito.

```bash
E2E_BASE_URL=http://localhost:9030 npx playwright test tests/e2e/public-booking.spec.js
```

I test usano solo dati finti (`e2e.*@example.org`) e non vanno eseguiti in
produzione.

## Comandi

```bash
npm run test
npm run test:e2e
npm run build
```
