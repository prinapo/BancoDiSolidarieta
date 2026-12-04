# BancoDiSolidarieta

Portale open source per la gestione di un banco di solidarietà: assistiti, volontari, distribuzioni, prenotazioni, documenti e magazzino.

**Stato:** prototipo funzionante, dati dimostrativi.

- Prototipo web: <https://banco.57.131.50.250.nip.io>
- Prenotazioni: <https://banco.57.131.50.250.nip.io/prenota>
- Login staff: <https://banco.57.131.50.250.nip.io/login>
- Admin Directus: <https://banco.57.131.50.250.nip.io/admin>

## Stack

- Quasar 2 + Vue 3 + Vite + Pinia + Axios
- Directus 11.17.4 + PostgreSQL 16
- Estensione Directus `directus/extensions/banco-api`
- Docker Compose + nginx
- Vitest + Playwright

## Avvio locale

```bash
cp .env.example .env
# genera valori sicuri per DIRECTUS_KEY, DIRECTUS_SECRET, DB_PASSWORD, ADMIN_PASSWORD
docker compose up -d
npm install
npm run dev
```

Frontend: <http://localhost:9030>  
Directus: <http://localhost:8057/admin>

## Struttura

```text
src/                 frontend Quasar
directus/            schema, estensione, seed
scripts/             bootstrap, seed, import, backup
docs/                architettura, API, deploy, GDPR
tests/               unit, integration, e2e
deploy/              nginx, produzione
```

## Documentazione

- [`docs/plan.md`](docs/plan.md) — piano completo
- [`docs/api.md`](docs/api.md) — contratto API del prototipo
- [`docs/deployment.md`](docs/deployment.md) — deploy IONOS + Docker + nginx
- [`docs/operations.md`](docs/operations.md) — backup, restore, smoke test
- [`docs/adoption.md`](docs/adoption.md) — adozione da parte di un altro banco
- [`docs/migration.md`](docs/migration.md) — import Excel/CSV e cutover
- [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) — codice di condotta
- [`AGENTS.md`](AGENTS.md) — regole per gli agenti

## Deploy FTP

Domini:

- sviluppo: `development.bdsgp2.org` → Directus su questa VPS (`https://banco.57.131.50.250.nip.io/api`)
- produzione: `volontari.bdsgp2.org` → Directus su un'altra VPS (`https://api.volontari.bdsgp2.org`, da attivare)

```bash
cp .env.ftp.example .env.ftp
# compilare FTP_DEV_* e FTP_PROD_*
cp .env.development.example .env.development
cp .env.production.example .env.production
# verificare VITE_API_URL del backend

npm run deploy:init:dev
npm run release:dev
npm run release:prod
```

Dettagli in [`docs/deployment.md`](docs/deployment.md).

## Licenza

MIT — vedi [`LICENSE`](LICENSE).

Directus è distribuito con licenza separata (BSL 1.1 per la versione 11.x). Verificare i termini prima di un uso in produzione.
