# BancoDiSolidarieta — istruzioni per gli agenti

## Obiettivo

Portale per banchi di solidarietà: assistiti, volontari, distribuzioni, prenotazioni, documenti e magazzino.

## Stack

- Frontend: Quasar 2 + Vue 3 + Vite + Pinia + Axios, JavaScript.
- Backend: Directus 11.17.4 + PostgreSQL 16.
- Estensione backend: `directus/extensions/banco-api` (Node, endpoint custom).
- Test: Vitest + Playwright.
- Deploy: Docker Compose + nginx su VPS IONOS. La produzione è gestita solo dall'umano.

## Ambienti

- `local`: sviluppo dell'agente, dati finti.
- `dev`: piattaforma di test condivisa, dati finti. Il deploy in development è consentito agli agenti senza autorizzazione.
- `prod`: VPS IONOS, solo umano e solo con autorizzazione esplicita.

**L'agente non ha accesso alla produzione, non usa dati reali e non inserisce segreti nel repository.**

## Comandi

```bash
npm install
npm run dev          # Vite su :9030
npm run build
npm run test
docker compose up -d # PostgreSQL :5433 + Directus :8057
```

Directus admin locale: `http://127.0.0.1:8057/admin` (credenziali in `.env` locale, mai committate).

## Regole di codice

- Un'azione di business = un use case in `src/usecases/`.
- I componenti non chiamano Axios direttamente: passano da store → use case → service.
- I service fanno solo chiamate API.
- Gli stati persistiti si scrivono da un solo punto (state machine/use case).
- Funzioni pure in `src/utils/`.
- Gestione errori centralizzata, niente try/catch duplicati.
- Mobile-first, accessibilità di base, testi in italiano.
- Non introdurre dipendenze senza motivazione.
- **Usa prima i componenti Quasar**; niente equivalenti custom se esiste un modulo adatto.
- **Nessun colore diretto nei componenti**: solo token `--banco-*` o palette Quasar.
- **Niente logica duplicata**: estrai in `src/utils/`, composable o componente condiviso.
- **Esegui sempre `npm run lint`, `npm test` e `npm run build:dev`.**
- Dettagli in [`docs/coding-standards.md`](docs/coding-standards.md).

## Aree di proprietà

| Area | File |
|---|---|
| Backend Directus | `directus/**`, `scripts/bootstrap.mjs`, `scripts/seed.mjs` |
| Frontend | `src/**` |
| Test | `tests/**` |
| DevOps | `docker-compose*.yml`, `deploy/**`, `scripts/*.sh`, `.github/**` |
| Documentazione | `docs/**` |

## Definition of Done

- codice implementato;
- test unit/integration/E2E aggiunti o motivati;
- lint/build verdi;
- documentazione aggiornata;
- nessun segreto o dato reale;
- permessi verificati;
- PR piccola e descrittiva.

## Regole Git

- `main` stabile.
- Branch `feat/<id>-slug`, `fix/<id>-slug`, `docs/<id>-slug`.
- Conventional Commits.
- Nessun commit diretto su `main`.
- Nessun `git push --force` su `main`.

## Dati

- Solo dati finti in sviluppo.
- Non importare il file Excel reale nel repository.
- Il link pubblico è unico per il banco e non deve mostrare nomi di altri assistiti.
