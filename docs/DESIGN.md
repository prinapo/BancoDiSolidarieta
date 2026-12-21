# DESIGN.md — BancoDiSolidarieta

**Versione:** 1.0
**Data:** 2026-12-21
**Direzione:** Caldo e rigoroso (solo `banco`, tema chiaro + tema scuro)
**Riferimenti:** [`docs/design-references.md`](./design-references.md)

Questo file dice agli agenti **come deve apparire** l'app. `AGENTS.md` dice come
costruirla. In caso di dubbio, questo documento e `src/css/app.scss` prevalgono
sull'ispirazione: non si introducono colori, font o componenti fuori da qui.

Regole non negoziabili (già in `docs/coding-standards.md`):

- tutti i colori letterali vivono solo in `src/css/app.scss` (test:
  `tests/unit/theme.spec.js`);
- si usano prima i componenti Quasar, poi le classi condivise di `app.scss`;
- niente nuovi design system paralleli, niente Tailwind o librerie UI.

---

## 1. Tema visivo e atmosfera

**Caldo nei colori e nel tono, rigoroso in griglia, tipografia e gerarchia.**

- **Calore**: arancio del banco (`--banco-primary`), slate (`--banco-secondary`),
  superfici morbide, messaggi umani e non punitivi.
- **Rigore**: una sola azione primaria per schermata, scala tipografica fissa,
  spaziature su base 4, bordi sottili, ombre discrete, zero decorazione inutile.
- **Dignità**: l'app è usata da persone in situazioni fragili e da volontari
  sotto pressione. Niente gamification, niente toni allegri eccessivi, niente
  informazioni sensibili esposte senza necessità.
- **Mobile-first**: si progetta da 360px di larghezza; il desktop è un
  miglioramento progressivo.
- **Chiaro e scuro** hanno pari dignità: ogni schermata va verificata in
  entrambi i temi.

Le superfici sono due: **app staff** (densa, operativa) e **link pubblico di
prenotazione** (minimale, leggibile da chiunque, anche da anziani).

---

## 2. Palette e ruoli

La fonte unica è `src/css/app.scss`, che definisce `--banco-*` per
`body.body--light` e `body.body--dark` e li mappa sui token Quasar (`--q-*`).
Il tema chiaro attuale resta la base; il tema scuro usa i valori qui sotto.

### Tema chiaro

| Token | Valore | Ruolo |
|---|---|---|
| `--banco-primary` | `#c24b10` | azione primaria, selezione, link evidenziati |
| `--banco-primary-dark` | `#9f3f0b` | estremo scuro del gradiente hero |
| `--banco-primary-strong` | `#9f3f0b` | testo/icona primaria su superfici chiare (6.58:1 su bianco) |
| `--banco-primary-soft` | `#fbe2d5` | fondo di badge, banner, stati selezionati tenui |
| `--banco-on-primary` | `#ffffff` | testo su `--banco-primary` (4.87:1) |
| `--banco-secondary` / `--banco-accent` | `#315762` | colore istituzionale, header, focus di sezione |
| `--banco-accent-soft` | `#e7edef` | fondo informazioni secondarie |
| `--banco-background` | `#efefef` | sfondo pagina |
| `--banco-surface` | `#ffffff` | card, dialoghi, header |
| `--banco-surface-alt` | `#f4f5f5` | campi readonly, righe alternate, disabled |
| `--banco-border` | `#d6dee1` | separatori e bordi non interattivi |
| `--banco-border-interactive` | `#6b838c` | bordo dei controlli interattivi (≥3:1: 4.00 su `surface`, 3.48 su `background`, 3.66 su `surface-alt`) |
| `--banco-ink` | `#315762` | testo principale (7.86:1 su bianco) |
| `--banco-muted` | `#4c6670` | testo secondario (6.10:1 su bianco, 5.31:1 su sfondo) |
| `--banco-positive` / `-soft` | `#526842` / `#e7eeda` | successo |
| `--banco-negative` / `-soft` | `#8f4038` / `#f3ded8` | errore, azioni distruttive |
| `--banco-warning` / `-ink` / `-soft` | `#b7791f` / `#8a5a00` / `#f7ebcb` | attenzione |
| `--banco-info` / `-soft` | `#2f6f7e` / `#dceef1` | informazione |
| `--banco-hero-from` / `--banco-hero-to` / `--banco-on-hero` | `#c24b10` / `#9f3f0b` / `#ffffff` | header e hero |

**Nota di contrasto**: `--banco-primary` su `--banco-background` è 4.24:1.
Non usarlo per testo piccolo su sfondo: per testo e icone usa
`--banco-primary-strong`.

### Tema scuro

| Token | Valore | Ruolo |
|---|---|---|
| `--banco-primary` | `#f08a4b` | azione primaria, selezione |
| `--banco-primary-dark` | `#c9631f` | estremo scuro del gradiente hero |
| `--banco-primary-strong` | `#ffb47f` | testo/icona primaria (8.36:1 su `-soft`, 9.17:1 su surface) |
| `--banco-primary-soft` | `#3a2418` | fondo badge/banner/stati tenui |
| `--banco-on-primary` | `#1b120c` | testo su `--banco-primary` (7.42:1) |
| `--banco-secondary` / `--banco-accent` | `#8fb7c2` | colore istituzionale, accenti |
| `--banco-accent-soft` | `#1f3138` | fondo informazioni secondarie |
| `--banco-background` | `#15191b` | sfondo pagina |
| `--banco-surface` | `#1c2326` | card, dialoghi, header |
| `--banco-surface-alt` | `#232c30` | campi readonly, righe alternate, disabled |
| `--banco-border` | `#33424a` | separatori e bordi non interattivi |
| `--banco-border-interactive` | `#6d8a94` | bordo dei controlli interattivi (≥3:1: 4.34 su `surface`, 4.81 su `background`, 3.87 su `surface-alt`) |
| `--banco-ink` | `#eef2f3` | testo principale (14.14:1 su surface) |
| `--banco-muted` | `#a9b8bf` | testo secondario (7.81:1 su surface) |
| `--banco-positive` / `-soft` | `#a9c78f` / `#22301c` | successo |
| `--banco-negative` / `-soft` | `#ff9d90` / `#3a211f` | errore |
| `--banco-warning` / `-ink` / `-soft` | `#f0be6a` / `#ffd18a` / `#3a2d16` | attenzione |
| `--banco-info` / `-soft` | `#8fc7d3` / `#1c2f34` | informazione |
| `--banco-hero-from` / `--banco-hero-to` / `--banco-on-hero` | `#7a3a14` / `#3f2110` / `#fff7f2` | header e hero |

Nel tema scuro le ombre usano nero (`rgb(0 0 0 / 35–45%)`) e il focus ring
usa `rgb(240 138 75 / 45%)`; gli altri token derivati (`--banco-text`,
`--banco-text-muted`, `--banco-success`, `--banco-danger`, ecc.) restano alias
dei token sopra.

**Regole colore**:

- ogni informazione di stato ha **icona + testo**, mai solo il colore;
- colore personalizzato salvato negli eventi "altro": va solo mostrato come
  accento, mai usato come unico segnale; in dark va verificato il contrasto;
- niente colori nuovi fuori da questa tabella senza una decisione tracciata.

---

## 3. Tipografia

**Un solo font: Manrope Variable** (licenza SIL OFL), self-hosted in
`public/fonts/` (solo subset latino, `.woff2`, `font-display: swap`), con
fallback `'Segoe UI', system-ui, -apple-system, sans-serif`. Non si caricano
font da CDN esterni. Le icone restano quelle Quasar/Material.

| Stile | Mobile | Desktop | Peso | Uso |
|---|---|---|---|---|
| Display | 28px / lh 1.15 | 36px / lh 1.1 | 800 | hero pubblico, stati vuoti |
| Titolo pagina (h1) | 22px / lh 1.2 | 26px / lh 1.2 | 800 | titolo di pagina e dialogo |
| Sezione (h2) | 18px / lh 1.25 | 20px / lh 1.25 | 700 | titoli di card e gruppi |
| Testo grande | 17px / lh 1.5 | 18px / lh 1.5 | 500 | flusso pubblico, conferme |
| Corpo | 16px / lh 1.5 | 16px / lh 1.5 | 500 (400 nei testi lunghi) | testo normale, campi |
| Meta | 14px / lh 1.4 | 14px / lh 1.4 | 500 | date, stato, aiuti sui campi |
| Overline | 12px / lh 1.3, Maiuscoletto, tracking 0.06em | 12px | 700 | etichette di gruppo, sezioni menu |

Regole:

- i numeri in stat card, conteggi e tabelle usano `font-variant-numeric: tabular-nums`;
- nessun testo di contenuto sotto i 14px; niente più di due pesi nella stessa card;
- titoli in Manrope 700/800, non in serif;
- niente `!important` per cambiare dimensioni se esiste una classe Quasar adatta.

---

## 4. Componenti

Prima Quasar, poi le classi condivise (`banco-card`, `banco-hero`,
`banco-error-banner`, …). Tutto vive in `src/css/app.scss`.

| Componente | Regola |
|---|---|
| **Bottoni** | altezza minima 44px (40px solo toolbar desktop); testo + icona quando aiuta; `aria-label` se solo icona; una sola azione piena primaria per schermata/sezione; secondarie tonali (`bg-primary-soft` + `text-primary-strong`) o outline; azioni distruttive `color="negative"` solo quando serve davvero |
| **Campi** | `q-input`/`q-select` con label sempre visibile, non solo placeholder; 16px nel campo (evita zoom iOS); messaggio di errore sotto il campo, legato con `aria-describedby`; readonly con `bg-surface-alt` |
| **Card** | classe `banco-card`: raggio 16px, bordo 1px `--banco-border`, ombra lieve, padding 16px mobile / 20px da sm; se cliccabile, hover + `focus-visible` visibile |
| **Header pagina** | `PageHeader`: indietro (se serve), titolo h1, al massimo una azione primaria; sottotitolo meta; compatta su mobile |
| **Badge di stato** | `StatusBadge`: sfondo soft + testo strong + icona, forma a pillola; mai solo colore |
| **Banner** | icona + titolo breve + eventuale azione; `role="status"` per esito, `role="alert"` per errore; non usare per pubblicità |
| **Dialoghi** | full-screen su xs con footer sticky e safe-area; da sm `min(680px, 94vw)`, raggio 16px; azione primaria a destra, annulla a sinistra; titolo chiaro |
| **Liste** | righe min 56px, separatore `--banco-border`, tap target intero, nessun swipe come unica azione |
| **Stat card** | numero grande tabulare, etichetta muted; massimo 2 colonne a 360px |
| **Controlli interattivi** | bordo 1px `--banco-border-interactive` (≥3:1 su `surface`, `background` e `surface-alt` in chiaro e scuro) per celle calendario, bottoni slot e legenda "Non disponibile"; i separatori non interattivi usano `--banco-border` |
| **Calendario** | celle giorno min 44×44, bordo `--banco-border-interactive`, stato selezionato con sfondo + icona check, giorno non prenotabile leggibile ma chiaramente inattivo |
| **Slot di prenotazione** | bottoni grandi a griglia (min 48px di altezza), bordo `--banco-border-interactive`, etichetta orario leggibile, stato selezionato con bordo + check; nessuna selezione solo per colore |
| **Stati vuoti** | `EmptyState`: icona, titolo, una frase, azione facoltativa; mai vuoto senza spiegazione |
| **Focus** | anello visibile (`--banco-focus-ring`) su ogni elemento interattivo; mai `outline: none` senza sostituto |

---

## 5. Layout e spaziature

- Scala spaziature: **4, 8, 12, 16, 20, 24, 32, 40, 48** px. Fuori scala solo
  per eccezioni motivate.
- Margini laterali: 16px su mobile, 24px da tablet.
- Larghezza contenuto: **1120px** per l'app staff (`page-wrap`), **560px** per
  la pagina pubblica di prenotazione.
- Spazio tra sezioni: 24px mobile, 32px desktop. Tra card in lista: 12px.
- Padding interno card: 16px mobile, 20px desktop.
- Griglia Quasar a 12 colonne: su mobile una colonna, da sm due, da md tre/due
  secondo densità.
- Header dell'app compatto; niente elementi che spingano il contenuto sotto la
  piega oltre il necessario.

---

## 6. Profondità ed elevazione

- **Livello 0**: superficie piatta con bordo `--banco-border` (default).
- **Livello 1**: `--banco-shadow` per card e header (molto lieve).
- **Livello 2**: `--banco-shadow-lg` per menu, popup, dialoghi.
- Il gradiente `--banco-hero-from → --banco-hero-to` è l'unico gradiente
  decorativo concesso (hero e header pubblico).
- Raggi: 8px (input e chip), 12px (bottoni e badge), 16px (card e dialoghi),
  24px (hero), pillola per badge.

---

## 7. Do e Don't

**Do**

- usa i token `--banco-*` o le classi Quasar;
- una sola azione primaria visibile per schermata;
- verifica sempre 360px, desktop, chiaro e scuro;
- scrivi testi brevi, in italiano, orientati all'azione ("Prenota il ritiro",
  non "Effettua la prenotazione del pacco alimentare");
- accompagna gli errori con cosa fare ("Riprova", "Contatta il banco");
- usa icone per rinforzare, non per sostituire le parole.

**Don't**

- niente hex, `rgb()`, `rgba()` o nomi colore nei componenti;
- niente font diversi da Manrope (le icone sono un'eccezione);
- niente ombre pesanti, bordi spessi, animazioni decorative;
- niente colori di stato come unica informazione;
- niente più di un bottone pieno primario nella stessa area;
- niente testi sotto i 12px, niente placeholder al posto della label;
- niente nuovi componenti custom se Quasar ne ha uno adatto;
- niente cambiamenti di logica o di dominio dentro task di design.

---

## 8. Comportamento responsive

Breakpoint Quasar: **xs < 600**, **sm 600–1023**, **md 1024–1439**, **lg ≥ 1440**.

- Costruisci prima xs (360px), poi aggiungi da sm in su.
- Target touch minimo 44×44px, distanza minima tra azioni 8px.
- Dialoghi e menu diventano full-screen su xs; footer con
  `env(safe-area-inset-bottom)`.
- Le tabelle dense su xs diventano card o righe impilate; nessuno scroll
  orizzontale della pagina.
- Statistiche: 2 colonne a 360px, 3–4 da sm.
- Testo scalabile fino al 200% senza perdita di contenuto.
- Verifica anche il tablet in orizzontale per la distribuzione.

---

## 9. Accessibilità

Obiettivo **WCAG 2.2 AA**:

- contrasto ≥ 4.5:1 per il testo normale, ≥ 3:1 per testo grande, icone e bordi
  interattivi (i valori in §2 sono verificati);
- focus sempre visibile e ordine di tabulazione logico;
- ogni azione ha testo visibile oppure `aria-label`;
- esiti e errori annunciati (`role="status"` / `role="alert"`);
- stato mai comunicato solo con il colore (icona + testo);
- `prefers-reduced-motion`: animazioni ridotte a comparse immediate;
- nessun contenuto lampeggiante, nessun autoplay;
- il flusso pubblico di prenotazione deve essere usabile da tastiera e da
  screen reader.

---

## 10. Tema chiaro e scuro

- All'avvio il tema segue il sistema (`prefers-color-scheme`).
- In `ImpostazioniPage` c'è la scelta **Sistema / Chiaro / Scuro**, persistita
  in `localStorage` con chiave dedicata (`banco_theme`), mai insieme ai token di
  sessione.
- L'applicazione del tema avviene prima del mount (nessun lampo bianco) tramite
  Quasar Dark (`body--dark`) e aggiorna `<meta name="theme-color">`.
- I colori delle card, del calendario, dei badge e delle statistiche vanno
  verificati in entrambi i temi; il tema scuro non è un'inversione automatica.
- Lo script `scripts/theme-colors.mjs` legge i token del tema chiaro da
  `src/css/app.scss` e quelli del tema scuro (`themeColorsDark`, per
  `%THEME_COLOR_DARK%`): non cambiare i nomi dei token che usa.

---

## 11. Guida rapida per gli agenti

```text
Stai modificando UI di BancoDiSolidarieta.
Leggi DESIGN.md. Direzione: caldo e rigoroso, mobile-first, chiaro + scuro.
Colori solo con token --banco-* o classi Quasar (nessun letterale nei componenti).
Font unico: Manrope. Un solo bottone primario per schermata.
Stati sempre con icona + testo. Target minimo 44px. Focus visibile.
Verifica 360px e desktop, chiaro e scuro. Testi in italiano, brevi.
Non cambiare logica di dominio, API o permessi. Esegui lint, test e build:dev.
```

Riferimenti visivi e cosa prendere da ciascuno: [`design-references.md`](./design-references.md).
