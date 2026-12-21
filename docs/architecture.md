# Architettura — BancoDiSolidarieta

## Vista d'insieme

```text
Browser (Quasar SPA/PWA)
   │ HTTPS
   ▼
nginx (VPS IONOS)
   ├─ /            → Quasar (Vite/build)
   ├─ /api/        → Directus REST
   └─ /admin       → Directus Studio
                        │
                        ▼
                 Directus 11.17.4
                   ├─ collezioni e permessi
                   ├─ file privati
                   ├─ auth
                   └─ estensione /banco-api
                        │
                        ▼
                   PostgreSQL 16
```

## Frontend

- Quasar 2 + Vue 3 + Vite, JavaScript.
- Pinia per lo stato UI.
- Axios con token Directus.
- Layer `services/` per le chiamate API.
- Pagine pubbliche: `/prenota`.
- Pagine staff: `/dashboard`, `/distribuzione`, `/assistiti`, `/calendario`, `/statistiche`.

## Tema e colori

La fonte unica di palette, tipografia, componenti e accessibilità è
[`docs/DESIGN.md`](./DESIGN.md).

- `src/css/app.scss` è l'unica fonte dei colori letterali dell'app.
- I token `--banco-*` sono separati per tema: `:root, body.body--light` per il
  chiaro e `body.body--dark` per lo scuro. Comprendono `--banco-primary-strong`
  (testo/icona primaria contrastata), `--banco-hero-from`, `--banco-hero-to`,
  `--banco-on-hero` e `--banco-border-interactive` (bordo dei controlli
  interattivi, ≥3:1 in entrambi i temi).
- I colori sono mappati sui token Quasar (`--q-primary`, `--q-accent`, ecc.).
- **Preferenza tema**: `localStorage` chiave `banco_theme` con valori
  `system` / `light` / `dark` (separata dai dati di sessione; il logout non la
  cancella). Il bootstrap inline in `index.html` applica il tema prima del
  bundle per evitare il lampo del tema chiaro; a runtime gestiscono la scelta lo
  store `src/stores/theme.js` e le funzioni pure di
  `src/utils/themePreference.js`, usando `Dark` di Quasar (`body--dark`) e
  aggiornando `<meta name="theme-color">` in base al tema attivo.
- **Font**: Manrope Variable self-hosted in `public/fonts/` (licenza SIL OFL,
  subset latino `.woff2`, `font-display: swap`, preload in `index.html`,
  precache PWA tramite `globPatterns` `woff2`) con fallback
  `'Segoe UI', system-ui, -apple-system, sans-serif`. Nessuna CDN esterna.
- Manifest PWA, `theme-color` e icone leggono la palette da `src/css/app.scss`
  tramite `scripts/theme-colors.mjs`, che espone anche `themeColorsDark` per
  `%THEME_COLOR_DARK%`; `scripts/generate-icons.mjs` resta sul tema chiaro. Le
  icone si rigenerano con `npm run theme:icons`.
- Gli eventi standard usano token CSS per tipo (`--banco-accent`, `--banco-warning`,
  `--banco-primary`). Solo gli eventi `altro` salvano un colore personalizzato.
- I componenti non contengono colori letterali: un test unitario blocca eventuali
  regressioni fuori da `src/css/app.scss`.

## Backend

- Directus 11.17.4 pinned.
- Collezioni: assistiti, volontari, assegnazioni, calendario aperture, eccezioni, prenotazioni, consegne, notifiche email, impostazioni.
- Estensione `directus/extensions/banco-api` per:
  - slot pubblici;
  - prenotazione/riprenotazione/annullamento;
  - check-in;
  - overview e statistiche;
  - gestione calendario.
- Le email sono simulate in development e registrate in `notifiche_email`; in produzione si usa SMTP Brevo (vedi [`email-brevo.md`](./email-brevo.md)).

## Link pubblico

- Un solo link per il banco: `/prenota`.
- Mostra solo gli appuntamenti nei prossimi 10 giorni.
- Primo accesso con email; accessi successivi con cookie/sessione.
- Se l'email non è censita, crea un volontario `da_verificare` e notifica l'admin.
- Non mostra nomi di altri assistiti o volontari.

## Sicurezza

- Nessun segreto nel repository.
- Dati finti in sviluppo.
- Produzione su VPS separata, gestita solo dall'umano.
- File privati e link pubblico revocabile.
- Rate limiting sul link pubblico (da completare prima della produzione).

## Deploy

- Docker Compose + nginx.
- Ambienti: locale, dev, produzione.
- Produzione: IONOS, dominio da creare, TLS, backup.
