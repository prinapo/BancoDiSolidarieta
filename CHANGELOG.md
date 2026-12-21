# Changelog

## Epic E9 — Design system "caldo e rigoroso"

- Design system documentato in `docs/DESIGN.md` con board di riferimenti (`docs/design-references.md`): palette chiaro/scuro, tipografia, componenti, spaziature, elevazione, responsive e accessibilità WCAG 2.2 AA (#33).
- Font Manrope Variable self-hosted in `public/fonts/` (licenza SIL OFL, subset latino, precache PWA) e token `--banco-*` separati per tema chiaro e scuro, inclusi `--banco-primary-strong`, `--banco-hero-*` e `--banco-border-interactive` (#34, #44).
- Tema scuro con scelta Sistema / Chiaro / Scuro in Impostazioni: preferenza `banco_theme` in `localStorage`, bootstrap inline prima del bundle, store `src/stores/theme.js`, `Dark` di Quasar e `<meta name="theme-color">` dinamico (#36).
- Componenti condivisi allineati (`PageHeader`, `EntityCard`, `StatCard`, `StatusBadge` con icona + testo, `EmptyState`): focus ring, target 44px, safe-area, `prefers-reduced-motion` e classi condivise in `src/css/app.scss` (#38).
- Pilota del flusso pubblico `/prenota`: layout 560px, calendario e slot accessibili, dialoghi full-screen con focus trap, bordi interattivi ≥3:1, test unit/E2E su desktop e mobile 360px, chiaro e scuro, tastiera, zoom 200% e movimento ridotto (#40, #42, #44).
- Documentazione e stato epic E9 allineati (#33, #35, #37, #39, #41, #43, #45).

## 0.1.0 — prototipo

- Scaffold Quasar + Vite + Directus 11 + PostgreSQL.
- Docker Compose locale.
- Estensione `banco-api`.
- Link pubblico unico di prenotazione.
- Calendario aperture ricorrenti e slot da 5 minuti.
- Prenotazione con email, riprenotazione e notifica admin.
- Pagine staff: dashboard, distribuzione, assistiti, calendario, statistiche.
- Documentazione e agenti di sviluppo.
