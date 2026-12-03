# ADR-003 — Slot da 5 minuti, non esclusivi, tetto 3

**Stato:** accettato  
**Data:** 2026-12-03

## Contesto

La distribuzione ha 1 ora e 30 minuti per giorno e circa 60 appuntamenti su due giorni. Serve sapere chi arriva e quando, senza creare una fila rigida.

## Decisione

- Slot da 5 minuti.
- Più prenotazioni possono cadere nello stesso slot.
- Tetto soft di 3 prenotazioni per slot, configurabile dall'admin.
- Se lo slot è pieno, la UI propone lo slot precedente o successivo.
- Lo staff può forzare una prenotazione oltre il tetto, con nota.

## Conseguenze

- 18 slot/giorno × 3 = 54 posti/giorno.
- 60 appuntamenti su due giorni = 30/giorno: c'è margine.
- La prenotazione resta un aiuto organizzativo, non un vincolo rigido.
