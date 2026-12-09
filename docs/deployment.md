# Deploy in produzione — IONOS + Docker + nginx

> La produzione è gestita solo dall'umano. L'agente non ha accesso alla VPS, ai dati reali o ai segreti.

## Domini

| Ambiente | Dominio |
|---|---|
| Sviluppo | `development.bdsgp2.org` |
| Produzione | `volontari.bdsgp2.org` |

I domini sono:

- `https://development.bdsgp2.org` — frontend di sviluppo
- `https://volontari.bdsgp2.org` — frontend di produzione

Directus:

| Ambiente | Backend |
|---|---|
| Sviluppo | **questa VPS** — `https://api-dev.bdsgp2.org` |
| Produzione | **altra VPS** — `https://api.bdsgp2.org` (da attivare) |

Il frontend di sviluppo è già collegato al Directus di questa VPS. Il frontend
di produzione userà il Directus della VPS di produzione; finché quel backend non
esiste, il sito di produzione non avrà dati.

`VITE_API_URL` di sviluppo è quindi:

```env
VITE_API_URL=https://api-dev.bdsgp2.org
```

Il frontend di sviluppo usa `https://api-dev.bdsgp2.org`.
Per la produzione usare `https://api.bdsgp2.org`. Il frontend non richiede
modifiche al codice.

CORS del Directus di sviluppo deve includere:

```text
https://development.bdsgp2.org
https://volontari.bdsgp2.org
```

## Deploy della SPA via FTP

Approccio identico a `volontari`: build statica + upload FTP + release di backup
+ rollback.

### 1. Credenziali

```bash
cp .env.ftp.example .env.ftp
# compilare FTP_DEV_* e FTP_PROD_*
```

`.env.ftp` è ignorato da git. Non committarlo.

### 2. URL API della build

```bash
cp .env.development.example .env.development
cp .env.production.example .env.production
# impostare VITE_API_URL sull'URL pubblico di Directus
```

### 3. Primo deploy

```bash
npm run deploy:init:dev    # salva la build corrente come v0-legacy
npm run release:dev        # build + upload in root + releases/v<versione>/
```

### 4. Deploy successivi

```bash
npm run release:dev
npm run release:prod
```

Produzione chiede conferma interattiva. Per deploy non interattivi (CI o terminale
remoto autorizzato) usare `--yes`:

```bash
npm run deploy:prod -- --yes
```

### 5. Rollback

```bash
npm run rollback:dev -- v0-legacy
npm run rollback:prod -- v0.1.0
```

Le release precedenti restano in `releases/v<versione>/` sul server FTP.

## Email Brevo

La configurazione SMTP è descritta in [`email-brevo.md`](./email-brevo.md).
Le variabili `EMAIL_*` stanno in `.env.prod` e vengono caricate dal container
Directus tramite `env_file`.

## Prerequisiti

- VPS IONOS con Docker e Docker Compose.
- Dominio (da creare) puntato all'IP della VPS.
- nginx installato sull'host.
- Certificato TLS (Let's Encrypt/Certbot).
- Node.js 22 per la build del frontend (oppure artifact `dist/spa` già pronto).

## 1. Preparazione host

```bash
sudo apt update
sudo apt install -y docker.io docker-compose-plugin nginx certbot python3-certbot-nginx
sudo systemctl enable --now docker nginx
```

## 2. Codice e configurazione

```bash
git clone https://github.com/prinapo/BancoDiSolidarieta.git
cd BancoDiSolidarieta
cp .env.prod.example .env.prod
# compilare .env.prod con valori reali; generare i segreti con:
# openssl rand -hex 32
```

`.env.prod` è ignorato da git. Non copiarlo in issue, log o artifact.

## 3. Build frontend

Il compose di produzione serve `./dist/spa` con nginx:

```bash
npm ci
npm run build
```

Se la VPS non ha Node, costruire l'artifact altrove e copiare solo `dist/spa`.

## 4. Avvio stack di produzione

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml config
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d
docker compose --env-file .env.prod -f docker-compose.prod.yml ps
```

Servizi:

- `db`: PostgreSQL 16 pinned, volume `banco_db_data`;
- `directus`: Directus 11.17.4 pinned, uploads in `directus/uploads`;
- `web`: nginx pinned, SPA + gateway verso Directus; configurazione in
  `deploy/nginx.prod.conf`.

Directus non pubblica porte sull'host. L'unico servizio esposto è `web`, in
loopback: `127.0.0.1:9030` per la SPA e `127.0.0.1:8057` per API/Studio.

Verifica diretta:

```bash
curl -fsS http://127.0.0.1:8057/server/health
```

## 5. Schema e bootstrap

```bash
node scripts/bootstrap.mjs
# migrazione per prenotazioni senza famiglia e delegati
node scripts/migrate-booking-flow.mjs
# solo dati finti in dev; in produzione NON eseguire il seed demo
```

## 6. nginx e TLS

Copiare `deploy/nginx.conf` in `/etc/nginx/sites-available/banco`, sostituire il dominio e i path TLS, poi:

```bash
sudo ln -s /etc/nginx/sites-available/banco /etc/nginx/sites-enabled/banco
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d esempio.org
```

Se Directus è sullo stesso dominio, l'nginx dell'host inoltra i path API
(`/auth`, `/items`, `/banco-api`, `/server`, `/admin`, ...) a
`127.0.0.1:8057` e serve la SPA per le altre route. In alternativa, usare un
host separato per il backend e impostarlo in `VITE_API_URL`.

## 7. Backup

```bash
./scripts/backup.sh
```

Produce `backups/<timestamp>/db.dump`, `uploads.tar.gz` e `manifest.txt`.
Configurare un cron giornaliero e copiare i backup fuori dall'host, cifrati.
Dettagli in [`operations.md`](operations.md).

## 8. Collaudo

```bash
BASE_URL=https://development.bdsgp2.org ./scripts/smoke-prod.sh
```

Verifica HTTP 200 su `/`, `/prenota`, `/server/health`. Se l'API è dietro
`/api`, usare `SMOKE_HEALTH_PATH=/api/server/health`. Poi collaudare a mano:

- prenotazione con email;
- email non censita → notifica admin;
- check-in staff;
- fuori orario bloccato;
- ripristino backup provato.

## 9. Rollback

- Conservare l'immagine/tag precedente.
- `docker compose --env-file .env.prod -f docker-compose.prod.yml down`
- Ripristinare il backup con `RESTORE=yes ./scripts/restore.sh <cartella>`.
- Riavviare lo stack e ripetere lo smoke test.
- Ripristinare nginx e TLS se modificati.

## Note

- Non eseguire il seed demo in produzione.
- Non inserire dati reali in sviluppo.
- Il dominio è ancora da creare: promemoria a M0, M3, M6.
- Per l'adozione da parte di un altro banco: [`adoption.md`](adoption.md).
- Per l'import dei dati: [`migration.md`](migration.md).
