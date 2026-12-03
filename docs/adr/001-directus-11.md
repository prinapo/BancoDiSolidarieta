# ADR-001 — Directus 11 + PostgreSQL

**Stato:** accettato  
**Data:** 2026-12-03

## Contesto

Il progetto deve gestire assistiti, volontari, calendario, prenotazioni e documenti. Esiste già un'esperienza consolidata con Directus 11 in `volontari` e `ricette`.

## Decisione

Usare Directus 11.17.4 + PostgreSQL 16, con estensione endpoint `banco-api` per la logica verticale.

## Conseguenze

- CRUD, auth, ruoli e file pronti.
- Riuso dei pattern di `volontari`.
- Licenza Directus separata dal codice applicativo (MIT).
- La logica di prenotazione/check-in resta nell'estensione.
- Lo schema è PostgreSQL e resta portabile.
