# Operazioni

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

## Incidenti

- Raccogliere log e orario.
- Non cancellare dati.
- Ripristinare da backup se necessario.
- Documentare causa e rimedio.
- Non incollare dati personali reali in issue o chat.
