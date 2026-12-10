# Sync produzione → development

Serve a portare i dati reali di produzione in development per testare le
modifiche. La funzione è **solo per development** e non viene inclusa nella
build di produzione.

## Flusso

1. **Scarica da produzione**: legge le collezioni applicative da
   `PROD_SYNC_URL` usando un token **read-only**.
2. **Carica in development**: crea un backup JSON dei dati attuali, svuota le
   collezioni applicative e inserisce lo snapshot.

La scrittura avviene solo su development. La produzione viene solo letta.

## Collezioni sincronizzate

- assistiti
- volontari
- assegnazioni
- calendario_aperture
- eccezioni_calendario
- eventi_calendario
- iscrizioni_eventi
- prenotazioni
- consegne

Restano invariati:

- utenti Directus
- ruoli, policy e permessi
- password e passkey
- impostazioni
- notifiche email
- file/uploads

I collegamenti `volontari.user_id` vengono azzerati, perché gli utenti di
produzione non esistono in development.

## Configurazione development

Nel `.env` del server di development:

```env
DEV_SYNC_ENABLED=true
PROD_SYNC_URL=https://api.bdsgp2.org
PROD_SYNC_TOKEN=token-read-only-produzione
```

Le stesse variabili sono passate al container Directus da
`docker-compose.yml`. Dopo la modifica:

```bash
docker compose up -d directus
```

## Token di produzione

Creare in produzione un utente dedicato, ad esempio `sync@readonly.com`, con un
ruolo che abbia **solo lettura** sulle collezioni applicative. Generare un
token statico e incollarlo in `PROD_SYNC_TOKEN` nel `.env` di development.

Il token non deve mai finire nel repository, nel frontend o in chat.

## Uso

Nell'app di development, come admin, aprire **Sync** nel menu.

1. premere **Scarica da produzione**;
2. controllare i conteggi dello snapshot;
3. premere **Carica in dev** e confermare.

## Backup

Prima di ogni import viene creato un backup JSON in:

```text
/tmp/banco-dev-sync/backups/dev-<timestamp>/
```

La directory è `0700`, i file `0600`. Contiene dati personali reali: va eliminata
dopo l'uso e non va copiata nel repository.

## Sicurezza

- La pagina Sync esiste solo nelle build non-production.
- Gli endpoint richiedono livello `admin`.
- Il backend risponde `404` se `DEV_SYNC_ENABLED` non è `true`.
- Il token di produzione deve essere read-only e revocabile.
- Development contiene dati reali: accesso limitato e nessun export pubblico.
