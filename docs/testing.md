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

## Comandi

```bash
npm run test
npm run test:e2e
npm run build
```
