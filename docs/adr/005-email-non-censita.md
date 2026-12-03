# ADR-005 — Email non censita: non bloccare, notificare l'admin

**Stato:** accettato  
**Data:** 2026-12-03

## Contesto

Il link pubblico è unico e viene inviato su WhatsApp. Chi prenota può non essere ancora censito nell'anagrafica volontari.

## Decisione

Se l'email inserita non esiste:

- non bloccare la prenotazione;
- creare un volontario con stato `da_verificare`;
- collegare la prenotazione a quel volontario;
- inviare una notifica email all'admin;
- inviare conferma all'utente.

## Conseguenze

- Nessun volontario escluso.
- L'admin completa l'anagrafica e gestisce eventuali duplicati.
- Serve rate limiting per evitare spam di volontari fittizi.
