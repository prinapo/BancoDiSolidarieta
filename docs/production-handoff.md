# Passaggio in produzione

La produzione è gestita solo dall'umano. L'agente non ha accesso alla VPS di
produzione, ai suoi segreti o ai dati reali.

## Ordine consigliato

1. **Backup produzione** prima di qualsiasi modifica.
2. **Codice**: portare `main` sulla VPS di produzione.
3. **Dipendenze e build** con l'ambiente di produzione.
4. **`.env.prod`**: URL, segreti, admin e SMTP Brevo.
5. **Avvio stack** Docker Compose di produzione.
6. **Schema e ruoli**: `bootstrap.mjs` e `bootstrap-roles.mjs`.
7. **Dati**: decidere se importare o ripristinare (vedi sotto).
8. **Test email Brevo**.
9. **Smoke test**.
10. **Rollback** pronto.

## Codice e build

```bash
git fetch origin
git checkout main
git pull --ff-only
npm ci
npm run build:prod
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d
```

Verificare che `.env.production` contenga:

```env
VITE_API_URL=https://api.bdsgp2.org
```

## Schema e ruoli

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml exec directus \
  node scripts/bootstrap.mjs
docker compose --env-file .env.prod -f docker-compose.prod.yml exec directus \
  node scripts/bootstrap-roles.mjs
```

`bootstrap.mjs` è idempotente. `bootstrap-roles.mjs` crea i ruoli
`Volontario`, `Manager`, `Admin` e le policy.

## Dati

Prima di scegliere, verificare se il database di produzione è vuoto o contiene
già dati reali.

### Opzione A — produzione vuota, ripristino dal backup development

Il backup contiene anche utenti e ruoli di test: non è un ripristino pulito per
la produzione. Usarlo solo se si accetta di ripulire gli account demo
(`admin@example.org`, `manager@example.org`, `volontario@example.org`,
eventuali account di test).

### Opzione B — import dai file originali

È la strada preferita se i file ufficiali sono disponibili:

```bash
node scripts/import-anagrafiche.py --file <Consegna.xlsx> --apply
node scripts/import-ufficiali.py --file <Famiglie_official.xlsx> --apply
node scripts/import-volontari.mjs --file <contatti_univoci_meeting.csv> --apply
```

I file reali vanno caricati sulla VPS fuori dal repository, con permessi `0600`.

### Opzione C — migrazione dati selettiva da development

Se i file originali non sono più disponibili, serve un export delle sole
collezioni applicative (assistiti, volontari, assegnazioni, calendario,
eccezioni, eventi, impostazioni) e un import in produzione, **escludendo**
`directus_users`, ruoli e policy. Da concordare prima di procedere.

## Email Brevo

Configurazione completa: [`email-brevo.md`](./email-brevo.md).

Dopo il riavvio di Directus, test con token admin:

```bash
curl -sS -X POST https://api.bdsgp2.org/banco-api/staff/email/test \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"to":"info@bdsgp2.org"}'
```

Atteso: `configured: true`, `sent: true`, record `inviata` in
`notifiche_email`, email ricevuta.

## Smoke test

- `/server/health` → 200
- login admin app
- pagina Assistiti: filtro “Solo attivi” e modifica scheda
- pagina Volontari: modifica volontario
- pagina Utenti: cambio livello
- pagina Distribuzione
- pagina Calendario
- prenotazione pubblica con email reale
- ricezione email di conferma

## Rollback

- Ripristinare il backup del database.
- Ripristinare la release precedente del frontend.
- Riavviare Directus e nginx.
- Non cancellare i dati o i log durante l'analisi.

## Migrazione nome/cognome volontari

La migrazione da `nome` completo a `nome` + `cognome` si applica con:

```bash
# 1. aggiornare il codice e aggiungere il campo
git pull --ff-only
docker compose --env-file .env.prod -f docker-compose.prod.yml -f docker-compose.backend.yml restart directus

# 2. creare il campo con bootstrap
docker run --rm --network banco_internal -v /opt/banco:/app -w /app \
  --env-file .env.prod -e DIRECTUS_URL=http://directus:8055 node:22-bookworm \
  bash -lc "node scripts/bootstrap.mjs"

# 3. caricare il CSV originale in /tmp/contatti_univoci_meeting.csv (0600)
# 4. dry-run
docker run --rm --network banco_internal -v /opt/banco:/app \
  -v /tmp/contatti_univoci_meeting.csv:/data/volontari.csv:ro -w /app \
  --env-file .env.prod -e DIRECTUS_URL=http://directus:8055 node:22-bookworm \
  bash -lc "node scripts/migrate-volontari-nomi.mjs --file /data/volontari.csv"

# 5. apply
docker run --rm --network banco_internal -v /opt/banco:/app \
  -v /tmp/contatti_univoci_meeting.csv:/data/volontari.csv:ro -w /app \
  --env-file .env.prod -e DIRECTUS_URL=http://directus:8055 node:22-bookworm \
  bash -lc "node scripts/migrate-volontari-nomi.mjs --file /data/volontari.csv --apply"
```

Verificare che non restino volontari senza cognome e poi distribuire il frontend.
