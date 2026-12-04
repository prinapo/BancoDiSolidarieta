# Modello dati — prototipo

| Collezione | Campi principali |
|---|---|
| `assistiti` | id, codice, nome_referente, tipo, stato, indirizzo, telefono, note |
| `contatti` | id, assistito, nome, cognome, relazione, email, telefono, stato |
| `volontari` | id, nome, email, telefono, stato, user_id |
| `assegnazioni` | id, volontario, assistito, ruolo |
| `calendario_aperture` | id, nome, giorni_settimana, intervallo_settimane, data_inizio, data_fine, ora_inizio, ora_fine, slot_minuti, max_per_slot, attivo |
| `eccezioni_calendario` | id, calendario, data_originale, tipo, nuova_data, nuova_ora_inizio, nuova_ora_fine, note |
| `prenotazioni` | id, assistito (nullable), volontario, data, ora_inizio, ora_fine, email_inserita, stato, canale, sostituisce, note |
| `consegne` | id, prenotazione, assistito (nullable), data, esito, motivo, operatore, ritirato_da, delegato, note |
| `notifiche_email` | id, destinatario, oggetto, corpo, stato, date_created |
| `impostazioni` | id, chiave, valore |

## Stati

- Assistito: `attivo`, `sospeso`, `terminato`.
- Volontario: `attivo`, `sospeso`, `da_verificare`.
- Prenotazione: `attiva`, `annullata`, `ritirata`, `non_ritirata`.
- Consegna: `consegnato`, `non_venuto`.

## Regole

- Una sola prenotazione attiva per assistito o per volontario se la famiglia non è nota.
- Se manca il codice famiglia, la prenotazione nasce `da_associare` e viene agganciata al ritiro.
- Riprenotazione: la vecchia passa a `annullata`, la nuova nasce `attiva`.
- Slot da 5 minuti, max 3 prenotazioni (configurabile).
- Visibilità calendario: 10 giorni.
- Prenotazione consentita fino a 5 minuti prima dello slot.
- Fuori dagli orari di apertura: blocco server-side.
