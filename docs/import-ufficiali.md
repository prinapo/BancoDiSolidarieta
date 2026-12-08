# Import elenco ufficiale famiglie

Script: `scripts/import-ufficiali.py`

## Regole

- Il file ufficiale vince come identificativo: `CodiceFascicolo` diventa il campo `codice`.
- I campi ufficiali importati sono:
  - `codice_fascicolo`
  - `codice_fiscale`
  - `data_nascita`
  - `luogo_nascita`
  - `sesso`
  - `ufficiale = true`
- Per i record già presenti, indirizzo, telefono e note vengono conservati.
- I record non presenti nell'elenco restano nel database con `ufficiale = false`.
- Gli ex assistiti restano separati e vengono confrontati con l'elenco ufficiale.

## Corrispondenze confermate

Le 17 varianti confermate manualmente sono codificate nello script (`VARIANTS`).
I casi forzati come nuovi sono `12023` e `93101`; `93101` viene creato come `terminato`.

## Uso

```bash
python3 scripts/import-ufficiali.py --file /tmp/opencode/Famiglie_official.xlsx
```

Applicazione:

```bash
DIRECTUS_TOKEN=... python3 scripts/import-ufficiali.py \
  --file /tmp/opencode/Famiglie_official.xlsx --apply
```

Report: `/tmp/opencode/import-ufficiali.json`.

## Dati sensibili

Il file e il report contengono dati personali: vanno tenuti fuori dal repository con permessi `0600`.
