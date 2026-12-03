# ADR-004 — Riprenotazione atomica

**Stato:** accettato  
**Data:** 2026-12-03

## Contesto

Un volontario può sbagliare slot e deve poterlo cambiare. Non devono restare due prenotazioni attive per lo stesso assistito.

## Decisione

Quando viene creata una nuova prenotazione per un assistito con una prenotazione attiva:

1. la vecchia passa a `annullata` con motivo `riprenotazione`;
2. la nuova nasce `attiva`;
3. l'operazione avviene in una sola transazione;
4. se la nuova fallisce, la vecchia resta valida;
5. l'utente vede un messaggio di conferma e riceve una email.

## Conseguenze

- Storico completo.
- Nessuna doppia prenotazione attiva.
- Audit delle due operazioni.
