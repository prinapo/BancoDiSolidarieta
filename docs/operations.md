# Operazioni

## Impostazioni app e email

Le impostazioni generali, i contenuti delle email e l'invito calendario si
gestiscono dall'app, pagina **Impostazioni** (solo admin). I valori sono salvati
nella collezione Directus `impostazioni`; la configurazione SMTP resta in
`.env.prod`. Usa “Invia email di prova” con l'opzione `.ics` per verificare
casella e allegato.

## Backup

```bash
./scripts/backup.sh
```

Variabili principali (default sicuri):

| Variabile | Default | Note |
|---|---|---|
| `BACKUP_DIR` | `<repo>/backups` | cartella dei backup |
| `DB_CONTAINER` | `banco-db-1` | container PostgreSQL |
| `DB_NAME` | `DB_DATABASE` o `banco` | database |
| `DB_USER` | `banco` | utente |
| `UPLOADS_DIR` | `<repo>/directus/uploads` | upload Directus |
| `RETENTION_DAYS` | `14` | `0` disabilita la pulizia |

Ogni backup contiene `db.dump` (formato custom `pg_dump`), `uploads.tar.gz` e
`manifest.txt` con checksum. I file sono creati con permessi riservati e non
stampano mai password.

Programmare un cron giornaliero e copiare i backup fuori dall'host, cifrati.

## Restore

Il restore è distruttivo e richiede conferma esplicita:

```bash
RESTORE=yes ./scripts/restore.sh backups/20261203T120000Z
```

Sequenza:

1. backup di sicurezza dello stato attuale (salvo `PRE_RESTORE_BACKUP=0`);
2. stop Directus e gateway;
3. ricreazione database e `pg_restore`;
4. ripristino uploads;
5. riavvio Directus e gateway.

Provare il restore almeno una volta prima del go-live e poi con cadenza
trimestrale.

## Smoke test

```bash
BASE_URL=https://esempio.org ./scripts/smoke-prod.sh
```

Verifica HTTP 200 su `/`, `/prenota`, `/api/server/health`. Accetta
`RETRIES`, `RETRY_DELAY` e `SMOKE_INSECURE=1` (solo per certificati
self-signed in test).

## Aggiornamenti

- Testare in locale/dev.
- Backup prima dell'aggiornamento.
- Aggiornare un componente alla volta (immagini pinned).
- Verificare schema e permessi.
- Eseguire lo smoke test.
- Rollback se lo smoke test fallisce.

## Monitoraggio

- `/server/health` Directus.
- Log container: `docker compose --env-file .env.prod -f docker-compose.prod.yml logs -f`.
- Errori frontend.
- Backup completati.
- Scadenze certificato TLS.
- Spazio disco di `backups/` e `directus/uploads/`.

## Prenotazioni fantasma da consegne senza prenotazione

Le consegne senza prenotazione annullate con versioni precedenti alla 0.1.25
potevano lasciare una prenotazione `attiva` senza consegna. Lo script seguente
le individua (dry-run) e, con `--apply`, le elimina:

```bash
DIRECTUS_TOKEN=... node scripts/fix-walkin-fantasma.mjs
DIRECTUS_TOKEN=... node scripts/fix-walkin-fantasma.mjs --apply
```

## Recupero password utente Directus

`ADMIN_EMAIL` e `ADMIN_PASSWORD` in `.env.prod` servono solo alla prima
inizializzazione: Directus non li riapplica a un utente già esistente. Se la
password non funziona più, va reimpostata sul database.

```bash
cd /opt/banco

DB_DATABASE=$(grep '^DB_DATABASE=' .env.prod | cut -d= -f2)
DB_USER=$(grep '^DB_USER=' .env.prod | cut -d= -f2)

# stato dell'utente: active, ruolo, must_change_password, 2FA
docker exec -i banco-db-1 psql -U "$DB_USER" -d "$DB_DATABASE" -c \
"select id, email, status, role, must_change_password,
        (tfa_secret is not null) as has_2fa
   from directus_users
  where lower(email) = 'info@bdsgp2.org';"

# reset della password (non richiede la vecchia)
docker exec -it banco-directus-1 node /directus/cli.js users passwd \
  --email info@bdsgp2.org --password 'NuovaPasswordSicura1'
```

Note:

- usare almeno 8 caratteri e una maiuscola, come richiesto dall'app;
- se `status` non è `active`, riattivarlo dal pannello o dal database;
- se `has_2fa` è `true` e l'authenticator è perso, azzerare `tfa_secret` solo
  dopo aver verificato l'identità della persona;
- i ruoli `Manager` e `Admin` del progetto non hanno accesso a Directus Studio:
  l'utente entra dal portale, non da `/admin`.

## Incidenti

- Raccogliere log e orario.
- Non cancellare dati.
- Ripristinare da backup se necessario.
- Documentare causa e rimedio.
- Non incollare dati personali reali in issue o chat.
