# Modello dati — prototipo

| Collezione | Campi principali |
|---|---|
| `assistiti` | id, codice, codice_fascicolo, codice_fiscale, nome_referente, tipo, stato, indirizzo, telefono, data_nascita, luogo_nascita, sesso, ufficiale, note |
| `contatti` | id, assistito, nome, cognome, relazione, email, telefono, stato |
| `volontari` | id, nome, cognome, email (opzionale, non unica), telefono, stato, note, user_id |
| `assegnazioni` | id, volontario, assistito, ruolo |
| `calendario_aperture` | id, nome, giorni_settimana, intervallo_settimane, data_inizio, data_fine, ora_inizio, ora_fine, slot_minuti, max_per_slot, attivo |
| `eccezioni_calendario` | id, calendario, data_originale, tipo, nuova_data, nuova_ora_inizio, nuova_ora_fine, note |
| `prenotazioni` | id, assistito (nullable), famiglie (json, nullable), volontario, data, ora_inizio, ora_fine, email_inserita, stato, canale, sostituisce, note |
| `consegne` | id, prenotazione, assistito (nullable), data, esito, motivo, operatore, ritirato_da, delegato, note |
| `notifiche_email` | id, destinatario, oggetto, corpo, stato, date_created |
| `eventi_calendario` | id, titolo, tipo, data, ora_inizio, ora_fine, colore, luogo, descrizione, attivo |
| `iscrizioni_eventi` | id, evento, email, nome, note, date_created |
| `impostazioni` | id, chiave, valore |

## Ruoli e livelli applicativi

Ruoli e policy Directus creati da `scripts/bootstrap-roles.mjs`:

| Livello API | Ruolo | Policy | `app_access` | `admin_access` |
|---|---|---|---|---|
| `volontario` | `Volontario` | `Volontario` | false | false |
| `manager` | `Manager` | `Manager` | false | false |
| `admin` | `Admin` | `Admin` | false | false |
| `admin` | `Administrator` (esistente) | `Administrator` | true | true |

Il livello è ricavato dal ruolo/policy a ogni richiesta. Le tre policy hanno
solo il permesso `read` su `directus_users` filtrato a `$CURRENT_USER`, con
campi `id,first_name,last_name,email,role,status`. I volontari restano nella
collezione `volontari`; il collegamento a un utente Directus è
`volontari.user_id` (opzionale, un volontario può non avere account).

## Stati

- Assistito: `attivo`, `sospeso`, `terminato`.
- Volontario: `attivo`, `sospeso`, `da_verificare`.
- Prenotazione: `attiva`, `annullata`, `ritirata`, `non_ritirata`.
- Consegna: `consegnato`, `non_venuto`.

## Regole

- Una sola prenotazione attiva per assistito o per volontario se la famiglia non è nota.
- Se manca il codice famiglia, la prenotazione nasce `da_associare` e viene agganciata al ritiro.
- Riprenotazione: la vecchia passa a `annullata`, la nuova nasce `attiva`.
- Slot da 3 minuti, max 3 prenotazioni (configurabile).
- Una prenotazione può includere più famiglie (`famiglie`): il volontario ritira i pacchi di tutte le famiglie selezionate in una sola visita. Le famiglie non incluse nella prenotazione non compaiono nella distribuzione.
- Visibilità calendario: 10 giorni.
- Prenotazione consentita fino a 5 minuti prima dello slot.
- Fuori dagli orari di apertura: blocco server-side.
- Le regole di apertura hanno un intervallo di validità (`data_inizio`/`data_fine`). Per un cambio permanente si chiude la regola al giorno prima e si crea una nuova regola dalla data del cambio; non si cancella la vecchia, così lo storico resta leggibile.
- Le eccezioni restano per i casi singoli: chiusura, spostamento o orario diverso di una sola data.
- Gli eventi (`scarico_camion`, `pulizia_banco`, `altro`) hanno iscrizioni pubbliche; lo staff vede la lista, non fa check-in.
- Il colore degli eventi standard è un token del tema (CSS), non un valore salvato: `colore` resta vuoto. Solo gli eventi `altro` possono avere un colore personalizzato.
