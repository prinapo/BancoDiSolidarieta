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

## Comandi

```bash
npm run test
npm run test:e2e
npm run build
```
