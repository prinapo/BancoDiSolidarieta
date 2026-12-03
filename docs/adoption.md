# Adozione del progetto da parte di un altro banco

BancoDiSolidarieta è **single-tenant**: ogni banco crea la propria istanza, con
il proprio dominio, il proprio database e i propri dati. Non è un servizio
multi-organizzazione e non esiste un database condiviso tra banchi.

Questo documento è la guida minima per un altro banco che vuole partire dal
repository pubblico.

## 1. Prerequisiti

- una VPS (il riferimento del progetto è IONOS) con Docker e Docker Compose;
- un dominio o sottodominio puntato alla VPS;
- nginx sull'host e certificato TLS (Let's Encrypt/Certbot);
- Node.js 22 solo per build e script, oppure un artifact `dist/spa` già
  costruito;
- accesso amministrativo alla VPS: il deploy è un'operazione umana.

## 2. Fork e clone

```bash
git clone https://github.com/<tuo-account>/BancoDiSolidarieta.git
cd BancoDiSolidarieta
```

Non serve modificare il codice per cambiare nome, logo, contatti o orari:
quelle informazioni vivono nelle impostazioni Directus o nelle variabili
d'ambiente. Le personalizzazioni del codice, se necessarie, vanno in un fork e
in una PR separata.

## 3. Configurazione

```bash
cp .env.prod.example .env.prod
```

Compilare `.env.prod` con valori reali. Generare i segreti con:

```bash
openssl rand -hex 32
```

Campi principali:

| Variabile | Note |
|---|---|
| `DIRECTUS_KEY` | chiave casuale, obbligatoria |
| `DIRECTUS_SECRET` | segreto casuale, obbligatorio |
| `DB_DATABASE` | nome del database, default `banco` |
| `DB_USER` | utente del database |
| `DB_PASSWORD` | password robusta |
| `ADMIN_EMAIL` | email del primo amministratore |
| `ADMIN_PASSWORD` | password robusta del primo admin |
| `PUBLIC_URL` | URL pubblico con `https`, es. `https://banco.example.org` |
| `CORS_ORIGIN` | stesso URL pubblico |
| `WEB_SPA_BIND` | default `127.0.0.1:9030` |
| `WEB_API_BIND` | default `127.0.0.1:8057` |

`.env.prod` è ignorato da git. Non copiarlo in issue, chat, artifact o log.
Non inserire mai valori reali in `.env.prod.example`.

## 4. Build del frontend

Il compose di produzione serve `./dist/spa` con nginx:

```bash
npm ci
npm run build
```

Se la VPS non ha Node, costruire `dist/spa` in CI o su una macchina di build e
copiare solo l'artifact. Non serve pubblicare `node_modules`.

## 5. Avvio dello stack di produzione

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d
docker compose --env-file .env.prod -f docker-compose.prod.yml ps
```

Cosa fa il compose:

- `db`: PostgreSQL 16 pinned, volume persistente `banco_db_data`;
- `directus`: Directus 11 pinned, uploads in `directus/uploads`, estensioni e
  template montati in sola lettura;
- `web`: nginx pinned che serve la SPA e fa da gateway verso Directus.

Directus **non pubblica porte sull'host**: è raggiungibile solo dalla rete
interna del compose. L'unico servizio esposto è `web`, in loopback:
`127.0.0.1:9030` per la SPA e `127.0.0.1:8057` per l'API/Studio inoltrati
dall'nginx dell'host.

Verifica della configurazione, senza avviare nulla:

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml config
```

## 6. Schema e bootstrap

Dopo il primo avvio, applicare schema, collezioni e permessi con gli script
del progetto (quando presenti nella release):

```bash
node scripts/bootstrap.mjs
```

In produzione **non** eseguire il seed demo. Il seed con dati finti serve solo
a `local`/`dev`.

## 7. Dominio, nginx e TLS

Copiare `deploy/nginx.conf` nella configurazione dell'host, sostituire
`esempio.org` con il dominio reale e i path dei certificati:

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/banco
sudo ln -s /etc/nginx/sites-available/banco /etc/nginx/sites-enabled/banco
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d banco.example.org
```

L'nginx dell'host inoltra:

- `/` → `127.0.0.1:9030` (SPA);
- `/api/` e `/admin` → `127.0.0.1:8057` (gateway verso Directus).

Non modificare la configurazione nginx dell'host da script automatici: è una
scelta dell'amministratore della VPS.

## 8. Dati: finti in sviluppo, reali solo in produzione

- Nei repository, nei test e negli ambienti di sviluppo si usano **solo dati
  finti**.
- I dati reali degli assistiti restano sulla VPS di produzione, nel database e
  negli upload di quel banco.
- Non importare il file Excel reale nel repository.
- Per il passaggio dei dati reali usare la procedura in
  [`docs/migration.md`](migration.md), con dry-run e report.

## 9. Personalizzazione

Personalizzare senza toccare il codice:

- nome del banco, logo, contatti e testi istituzionali: impostazioni Directus
  o variabili d'ambiente;
- calendario di apertura, slot, capienza e cause di terminazione: collezioni
  Directus e pannello admin;
- link pubblico di prenotazione: unico, sempre lo stesso, revocabile;
- email: configurazione SMTP Directus.

Se una personalizzazione richiede una modifica al codice, tenerla separata e
documentarla nel fork. Non hardcodare nomi di persone, indirizzi o dati del
banco nel repository pubblico.

## 10. Backup, restore e smoke test

```bash
./scripts/backup.sh
BASE_URL=https://banco.example.org ./scripts/smoke-prod.sh
```

Il backup produce `db.dump`, `uploads.tar.gz` e `manifest.txt` in
`backups/<timestamp>/`. Programmare un cron giornaliero e copiare i backup
fuori dall'host, cifrati.

Il restore è distruttivo e richiede conferma esplicita:

```bash
RESTORE=yes ./scripts/restore.sh backups/20261203T120000Z
```

Provare il restore almeno una volta prima del go-live e poi con cadenza
trimestrale.

## 11. Aggiornamenti e rollback

1. Fare un backup.
2. Provare l'aggiornamento in locale/dev con dati finti.
3. Aggiornare un componente alla volta (immagini pinned).
4. Eseguire lo smoke test.
5. Se qualcosa fallisce, tornare al tag/immagine precedente e ripristinare il
   backup.

Non aggiornare Directus, PostgreSQL e frontend tutti insieme in produzione
senza collaudo.

## 12. Checklist di adozione

- [ ] fork/clone del repository;
- [ ] `.env.prod` compilato e mai committato;
- [ ] `npm ci && npm run build` completato;
- [ ] `docker compose --env-file .env.prod -f docker-compose.prod.yml config`
      valido;
- [ ] stack avviato e container healthy;
- [ ] schema/bootstrap applicato;
- [ ] admin creato e MFA configurata;
- [ ] dominio, nginx e TLS attivi;
- [ ] smoke test verde su `/`, `/prenota`, `/api/server/health`;
- [ ] backup automatico e restore provato;
- [ ] dati reali importati solo dopo il dry-run;
- [ ] seed demo assente in produzione;
- [ ] privacy/GDPR e retention verificati.

## 13. Licenze

Il codice applicativo è MIT (vedi `LICENSE`). Directus 11 ha una licenza
separata (BSL 1.1): verificare i termini prima dell'uso in produzione.
