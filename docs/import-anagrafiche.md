# Import anagrafica famiglie

Script: `scripts/import-anagrafiche.py`

Importa **solo assistiti** da `Consegna.xlsx`. Non importa volontari, assegnazioni, prenotazioni o consegne.

## Dati sensibili

- Il file Excel e il report contengono dati personali reali.
- Non vanno mai salvati nel repository.
- Usa un percorso esterno, ad esempio `/tmp/opencode/Consegna.xlsx`, con permessi `0600`.
- Il report predefinito è `/tmp/opencode/import-anagrafiche.json`.
- L'import è consentito solo in **development**, con autorizzazione.

## Colonne lette

### Foglio `Consegne`, righe 67–128

| Colonna | Campo |
|---|---|
| DF | cognome |
| DG | nome |
| DH | indirizzo |
| DL | indirizzo alternativo |
| DI | telefono |
| DJ | note |

### Foglio `Ex Assistiti`

| Colonna | Campo |
|---|---|
| A | cognome |
| B | nome |
| C | indirizzo |
| D | telefono |
| E | note |

Le altre colonne sono ignorate.

## Codici

I codici vengono generati in ordine:

- **FAM-001 … FAM-062**: famiglie attuali, stato `attivo`;
- **FAM-063 … FAM-086**: ex assistiti, stato `terminato`.

Tipo sempre `famiglia`.

Quando arriva l'elenco ufficiale, lo script aggiorna i record esistenti per `codice`. Per sovrascrivere correttamente, l'elenco ufficiale deve mantenere gli stessi codici o lo stesso ordine.

## Uso

Dry-run:

```bash
python3 scripts/import-anagrafiche.py --file /tmp/opencode/Consegna.xlsx
```

Applicazione con reset dell'anagrafica demo:

```bash
DIRECTUS_TOKEN=... python3 scripts/import-anagrafiche.py \
  --file /tmp/opencode/Consegna.xlsx --apply --reset --yes
```

`--reset` elimina, nell'ordine:

1. consegne
2. prenotazioni
3. assegnazioni
4. iscrizioni eventi
5. notifiche email
6. assistiti
7. volontari

Eseguire sempre un backup prima di `--reset`.
