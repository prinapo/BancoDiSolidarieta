# Migrazione

Per l'import dell'anagrafica famiglie da Excel vedi [`import-anagrafiche.md`](./import-anagrafiche.md).

Per l'elenco ufficiale vedi [`import-ufficiali.md`](./import-ufficiali.md).

Per i volontari vedi [`import-volontari.md`](./import-volontari.md). dei dati da Excel/CSV

Questa procedura serve a portare l'anagrafica assistiti dal vecchio Excel al
database Directus senza perdere dati e senza inserire dati reali nel
repository.

## Principi

- **Mai** committare il file Excel/CSV reale, report con dati reali o screenshot
  con nomi di assistiti.
- Il file di lavoro resta su una macchina autorizzata o sulla VPS di
  produzione, non nel repository.
- Prima si esegue sempre un **dry-run**; poi si valida il report; solo alla
  fine si applica.
- Il dry-run non chiama l'API e non scrive nulla.
- L'import è **solo creazione**: non aggiorna record esistenti. Per modifiche
  successive usare Directus o una procedura dedicata.
- Fare un backup prima di qualsiasi `--apply` in produzione.

## 1. Formato richiesto

Esportare il foglio in CSV con intestazione e almeno queste colonne:

| Colonna | Obbligatoria | Note |
|---|---|---|
| `codice` | sì | identificativo stabile, es. `FAM-001` |
| `cognome` | sì | cognome del referente/nucleo |
| `nome` | sì | nome del referente/nucleo |
| `indirizzo` | sì | indirizzo completo |

Esempio **finto**:

```csv
codice,cognome,nome,indirizzo
FAM-001,Rossi,Maria,Via Esempio 1 - Città Demo
FAM-002,Bianchi,Luca,Via Prova 22 - Città Demo
```

Il separatore viene rilevato automaticamente tra `,`, `;` e tab. Per forzarlo
usare `--delimiter ';'`. Le colonne extra vengono ignorate con un avviso nel
report; le colonne obbligatorie mancanti bloccano l'import.

## 2. Dry-run (default)

```bash
node scripts/import-excel.mjs \
  --file /percorso/assistiti.csv \
  --report /percorso/import-report.json
```

Output:

- riepilogo a video;
- report JSON con una riga per record, errori e warning;
- nessuna chiamata API, nessuna scrittura su Directus.

Il comando termina con codice diverso da zero se ci sono righe non valide: è
utile in CI o in una pipeline di validazione.

## 3. Report e validazione

Il report contiene:

- `summary`: totale, validi, invalidi, duplicati nel file, possibili duplicati,
  creati, saltati, falliti;
- `rows`: per ogni riga, numero di riga, valori, stato, errori, warning e
  payload previsto;
- `duplicates`: gruppi di codici duplicati.

Controlli automatici:

- presenza e unicità delle colonne obbligatorie;
- valori non vuoti per `codice`, `cognome`, `nome`, `indirizzo`;
- lunghezza massima e assenza di caratteri di controllo;
- `codice` duplicato **nel file** → tutte le righe del gruppo sono invalide;
- stessa persona (cognome + nome + indirizzo) con codici diversi → warning di
  possibile duplicato, da rivedere a mano;
- in `--apply`, controllo del `codice` già presente su Directus: il record
  viene saltato, non duplicato.

Correggere il CSV e ripetere il dry-run finché il report non è accettabile.

## 4. Applicazione

Serve un token Directus con permessi di creazione su `assistiti`. Preferire la
variabile d'ambiente, non la riga di comando (la cronologia shell può salvarla):

```bash
export DIRECTUS_URL="https://banco.example.org/api"
export DIRECTUS_TOKEN="<token-con-permessi-minimi>"

node scripts/import-excel.mjs \
  --file /percorso/assistiti.csv \
  --report /percorso/import-report-applied.json \
  --apply
```

- `DIRECTUS_URL` può essere l'URL Directus diretto o l'URL pubblico che passa
  da `/api`.
- `--apply` crea i record validi e salta quelli con `codice` già esistente.
  Le righe invalide restano nel report e non vengono inviate; le righe valide
  vengono comunque create. Per un import "tutto o niente", correggere il CSV
  fino a zero errori prima di usare `--apply`.
- Il report finale riporta `created`, `skipped_existing`, `failed` e il
  `remote_id` di ogni record creato.
- Se una chiamata fallisce, le altre proseguono e il report raccoglie l'errore.
  Il comando termina con codice 1 se ci sono fallimenti.

Mappatura predefinita:

| CSV | Directus `assistiti` |
|---|---|
| `codice` | `codice` |
| `cognome` + `nome` | `nome_referente` (oppure `cognome`/`nome` se presenti nello schema) |
| `indirizzo` | `indirizzo` |
| — | `stato = attivo` |
| — | `tipo` non impostato: vale il default dello schema (`famiglia`) |

Lo script legge i campi disponibili dalla collezione e include nel payload solo
quelli esistenti, per adattarsi a schema leggermente diversi.

## 5. Deduplica

La deduplica è volutamente prudente:

1. **Nel file**: `codice` uguale → gruppo invalido, intervento manuale.
2. **Verso Directus**: se `codice` esiste già, il record viene saltato.
3. **Possibili duplicati**: stessa persona con codice diverso produce un
   warning; non viene unita automaticamente. La decisione è umana.

Non cancellare o fondere record in automatico durante l'import. Se serve una
riconciliazione, farla dopo, con un backup e un report separato.

## 6. Cutover

Checklist consigliata:

1. Congelare il file Excel sorgente (sola lettura) e annotare data/ora.
2. Fare un backup completo della produzione:
   `./scripts/backup.sh`.
3. Eseguire il dry-run sul file definitivo e correggere gli errori.
4. Provare l'import su un ambiente con dati finti o su un database di test.
5. Eseguire `--apply` in produzione.
6. Confrontare i conteggi: righe CSV valide = creati + già esistenti.
7. Aprire Directus e controllare un campione di record (codice, nome,
   indirizzo, stato).
8. Eseguire lo smoke test:
   `BASE_URL=https://banco.example.org ./scripts/smoke-prod.sh`.
9. Comunicare ai volontari che il portale è la fonte ufficiale.
10. Tenere l'Excel in sola lettura per il periodo di affiancamento concordato.

## 7. Rollback

Se l'import produce dati sbagliati:

- fermare l'uso del portale;
- ripristinare il backup fatto prima del cutover:
  `RESTORE=yes ./scripts/restore.sh backups/<timestamp>`;
- verificare con lo smoke test;
- correggere il CSV e ripetere il dry-run.

Non tentare di cancellare manualmente centinaia di record senza backup: il
restore è più sicuro e verificabile.

## 8. Privacy e sicurezza

- Trasferire il CSV con canale cifrato (SFTP/SSH), non via email o chat.
- Cancellare i file temporanei e i report con dati reali dopo la verifica.
- Conservare i report solo dove sono protetti e per il tempo necessario.
- Non incollare righe reali in issue, PR, log o messaggi.
- Usare un token Directus dedicato, con permessi minimi e revocabile.
- Non inserire il token in `.env.prod.example`, nel repository o nei report.

## 9. Limiti noti

- Lo script legge **CSV**, non `.xlsx`: esportare il foglio in CSV.
- Non importa contatti del nucleo, richieste, volontari o assegnazioni.
- Non aggiorna record esistenti e non cancella record.
- Non unisce automaticamente possibili duplicati.
- Non gestisce più fogli o più file in un'unica esecuzione.
- La mappatura dei campi va verificata sul proprio schema Directus prima del
  primo `--apply`.
