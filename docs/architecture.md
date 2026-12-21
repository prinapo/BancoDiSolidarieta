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

- `src/css/app.scss` è l'unica fonte dei colori letterali dell'app.
- I colori di marca sono esposti anche come variabili Quasar (`--q-primary`, `--q-accent`, ecc.).
- Manifest PWA, `theme-color` e icone leggono la palette da `src/css/app.scss`
  tramite `scripts/theme-colors.mjs`; le icone si rigenerano con `npm run theme:icons`.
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
