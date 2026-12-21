# Linee guida di codice

Queste regole valgono per chiunque modifichi il progetto.

## Frontend

- **Design system**: per tipografia (Manrope), componenti, spaziature, elevazione, tema chiaro/scuro e accessibilità la fonte unica è [`docs/DESIGN.md`](./DESIGN.md). In caso di dubbio prevale su questo documento.
- **Quasar prima di tutto**: usa `q-card`, `q-btn`, `q-dialog`, `q-input`, `q-select`, `q-menu`, `q-list`, `q-item`, `q-banner`, `q-badge` prima di costruire equivalenti da zero.
- **Colori solo in `src/css/app.scss`**: niente hex, `rgb()`, `rgba()` o keyword come `white` nei componenti. Usa le variabili `--banco-*` o i token Quasar.
- **Niente codice duplicato**: se una logica serve in due punti, mettila in `src/utils/`, in una composable o in un componente condiviso.
- **Componenti piccoli**: sopra le ~300 righe, valuta l'estrazione di un componente o di una funzione.
- **Separazione dei livelli**: componente → store → use case → service. I componenti non chiamano Axios.
- **Accessibilità** (dettagli in `docs/DESIGN.md` §9): ogni azione deve avere `aria-label` o testo visibile; focus sempre visibile, target minimo 44px, stato mai comunicato solo con il colore, long press con alternative desktop e tastiera.
- **Testi in italiano**, mobile-first.

## Backend

- Gli endpoint staff controllano autenticazione e validano i payload.
- Le regole di dominio (sovrapposizioni, stati, date) stanno in funzioni condivise, non duplicate tra POST e PATCH.
- Le notifiche email simulate passano da `notifyEmail`.

## Controlli obbligatori

```bash
npm run lint
npm test
npm run build:dev
```

Prima di ogni deploy:

```bash
E2E_BASE_URL=http://localhost:9030 npx playwright test --config=playwright.config.js
```

## Dati

- Solo dati finti in sviluppo.
- Nessun segreto nel repository.
- Non usare la produzione.
