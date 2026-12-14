# Import volontari

Script: `scripts/import-volontari.mjs`

## Origine

Il CSV dei contatti storici contiene `Nome`, `Cognome`, `Email`, `Note`.
Le email possono essere più di una per riga e possono essere condivise tra
persone diverse.

Il file reale va tenuto fuori dal repository, in `/originaldata/`, con permessi
`0600`. Il report viene scritto in `/tmp/opencode/import-volontari.json` con gli
stessi permessi.

## Regole

- `nome` = nome.
- `cognome` = cognome.
- `stato` = `attivo`.
- `telefono` vuoto: il CSV non lo contiene.
- `email` è opzionale e non unica.
- I due campi sono separati: `nome` e `cognome`.
- Se una riga contiene più email, la prima valida diventa l'email principale;
  le altre finiscono nella nota come “Altre email: …”.
- Se più righe condividono la stessa email, l'email resta sulla riga senza nota
  di condivisione; le righe con note tipo “Condivisa con…” o “Prenotato tramite
  l'email di…” restano senza email.
- Le note originali vengono conservate.
- Nessuna assegnazione famiglia ↔ volontario viene creata.
- Nessun account Directus viene creato.

## Uso

Dry-run:

```bash
DIRECTUS_TOKEN=... node scripts/import-volontari.mjs \
  --file originaldata/contatti_univoci_meeting.csv
```

Applicazione:

```bash
DIRECTUS_TOKEN=... node scripts/import-volontari.mjs \
  --file originaldata/contatti_univoci_meeting.csv --apply
```

Il comando è idempotente: i volontari già presenti vengono saltati. Con
`--update` vengono aggiornati nome, email, stato e note.
