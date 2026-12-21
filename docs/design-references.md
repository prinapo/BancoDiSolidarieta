# Riferimenti di design — BancoDiSolidarieta

**Data:** 2026-12-21
**Ambito:** solo `banco`, direzione "caldo e rigoroso", tema chiaro e scuro.
**Uso:** board verificata da cui derivare pattern in `docs/DESIGN.md`. Non si
copiano loghi, layout 1:1 o font proprietari: si replicano gerarchia,
spaziature, comportamento e livello di rifinitura.

## Riferimenti scelti

| App | Riconoscimento | Cosa prendiamo | Cosa non prendiamo |
|---|---|---|---|
| **Structured** (unorderly GmbH, DE) | Apple Design Awards 2026 — finalista Inclusivity | scansione immediata della giornata, blocchi chiari, layout calmo, una decisione alla volta | la metafora del planner personale e le viste timeline complesse |
| **Things 3** (Cultured Code) | Apple Design Awards | gerarchia tipografica netta, una sola azione primaria, target generosi, cura dei dettagli di lista | estetica iOS proprietaria e font di sistema Apple |
| **Flighty** | Apple Design Awards | stato a colpo d'occhio, densità informativa leggibile su mobile, micro-animazioni sobrie | ricchezza visiva da app di viaggi |
| **Tide Guide** (Condor Digital, US) | Apple Design Awards 2026 — vincitore Visuals and Graphics | dati densi (tabelle, grafici, riepiloghi) leggibili su schermo piccolo, palette adattata al tema | grafici spettacolari e animazioni costose |
| **Guitar Wiz** (Bijoy Thangaraj, IN) | Apple Design Awards 2026 — vincitore Inclusivity | testi scalabili, contrasto forte, informazioni indipendenti dal colore, istruzioni chiare | interfaccia strumento musicale |
| **Primary** (Wood Metal Rocks LLC, US) | Apple Design Awards 2026 — vincitore Social Impact | UI minimale che lascia spazio al contenuto, tono autorevole e non sensazionalista | layout spaziale visionOS |
| **The Outsiders** (Gentler Stories LLC, SI) | Apple Design Awards 2026 — finalista Interaction | tono caldo e incoraggiante, messaggi non punitivi, visualizzazione dello stato attuale | metafore fitness e punteggi |

## Riferimenti di supporto

- **Focus Friend** (Hank Green) — Google Play Best App 2025: cura del
  micro-interaction e degli stati di attesa.
- **Reflectly, Ruff, Scripts, Trip.com** — Material Design Award: uso corretto
  delle primitive Material (bottoni, campi, card) senza invenzioni superflue.
- **GOV.UK Design System / NHS App** (non premiato, benchmark di usabilità
  pubblica): testi semplici, form accessibili, un solo compito per pagina — usato
  come metro per il link pubblico `/prenota`, non come stile visivo.

## Traduzione nelle superfici di `banco`

| Superficie | Riferimenti guida | Applicazione |
|---|---|---|
| **Link pubblico `/prenota`** | Primary, Things 3, Structured | un compito per pagina, calendario e slot chiari, pochi passi, testi grandi, zero decorazione |
| **App staff** (assistiti, volontari, calendario) | Things 3, Structured | liste scannerizzabili, azione primaria unica, header compatti, 44px ovunque |
| **Distribuzione mobile** | Structured, Flighty | righe leggibili a 360px, stato per famiglia immediato, statistiche compatte |
| **Statistiche e dashboard** | Tide Guide, Flighty | numeri tabulari, riepiloghi essenziali, grafici sobri |
| **Trasversale** | Guitar Wiz, The Outsiders | accessibilità AA+, tono caldo e non giudicante, mai solo colore |

## Fonti

- Apple Design Awards 2026: https://developer.apple.com/design/awards/
- Apple Newsroom, vincitori 2026:
  https://www.apple.com/newsroom/2026/06/apple-reveals-winners-of-the-2026-apple-design-awards/
- Google Play Best Apps 2025:
  https://blog.google/products-and-platforms/platforms/google-play/best-apps-games-2025
- Material Design Award:
  https://design.google/library/material-design-award-winners

Font scelto per l'implementazione: **Manrope Variable** (SIL Open Font License),
self-hosted, per il carattere caldo ma preciso; non proviene da nessuna delle
app sopra ed è liberamente utilizzabile.
