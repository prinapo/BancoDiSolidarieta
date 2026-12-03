# ADR-002 — Link pubblico unico

**Stato:** accettato  
**Data:** 2026-12-03

## Contesto

Lo staff invia su WhatsApp, ogni 15 giorni, un promemoria con il link al calendario delle prenotazioni. I volontari non sono tutti autenticati.

## Decisione

Usare un unico link pubblico per il banco (`/prenota`), sempre lo stesso, revocabile dall'admin.

Al primo accesso l'utente inserisce l'email. Se l'email non è censita, viene creato un volontario `da_verificare` e l'admin riceve una notifica. Gli accessi successivi usano un cookie di sessione.

## Conseguenze

- Un solo link da copiare su WhatsApp.
- Nessun nome di altri assistiti/volontari nella pagina pubblica.
- Necessari rate limiting e monitoraggio per evitare spam.
- In futuro si può passare a link personali o a login completo senza cambiare il modello dati.
