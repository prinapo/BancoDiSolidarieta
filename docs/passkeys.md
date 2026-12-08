# Accesso con passkey (impronta / Face ID)

## Obiettivo

Permettere allo staff (volontari, distribuzione, coordinamento) di entrare
nell'app con impronta digitale o Face ID, sia dalla web app sia dalla PWA
installata, mantenendo email+password come fallback e la gestione utenti in
Directus.

## Architettura

```
Browser / PWA
  @simplewebauthn/browser
        │  POST /banco-api/webauthn/...
        ▼
Directus 11 + estensione banco-api
  @simplewebauthn/server
        │  verifica cerimonia
        ▼
directus_sessions  ──►  POST /auth/refresh (Directus)  ──►  access token
```

- Directus resta la fonte di verità per utenti, ruoli, permessi e sessioni.
- Le credenziali WebAuthn sono salvate in `directus_users.auth_data.webauthn`:
  nessuna nuova collezione, nessun permesso aggiuntivo, dati leggibili solo
  dall'admin.
- Dopo la verifica della passkey l'estensione crea una riga in
  `directus_sessions`; il frontend la scambia con `/auth/refresh` come farebbe
  dopo un login normale. Così l'access token resta di 15 minuti ma la sessione
  dura quanto `REFRESH_TOKEN_TTL` (30 giorni, sliding).

## Endpoint

Tutti sotto `/banco-api/webauthn`.

| Metodo | Path | Auth | Descrizione |
|---|---|---|---|
| POST | `/register/options` | staff | opzioni di registrazione + challenge firmata |
| POST | `/register/verify` | staff | verifica e salva la credenziale |
| POST | `/login/options` | pubblico | opzioni per l'email indicata |
| POST | `/login/verify` | pubblico | verifica la passkey e crea la sessione |
| GET | `/credentials` | staff | elenco dispositivi dell'utente |
| DELETE | `/credentials/:id` | staff | rimuove un dispositivo |

La challenge è firmata con HMAC (`WEBAUTHN_SECRET`, fallback `SECRET`) e scade
dopo 5 minuti: non serve stato server-side.

## Configurazione

| Variabile | Default | Note |
|---|---|---|
| `WEBAUTHN_ALLOWED_ORIGINS` | `CORS_ORIGIN` | origini ammesse per le cerimonie |
| `WEBAUTHN_SECRET` | `SECRET` | chiave HMAC delle challenge |
| `WEBAUTHN_SESSION_TTL` | `REFRESH_TOKEN_TTL` | durata sessione creata dalla passkey |
| `ACCESS_TOKEN_TTL` | `15m` | invariato |
| `REFRESH_TOKEN_TTL` | `2592000` (30 giorni) | sessione lunga |

`RP ID` è il dominio dell'origine (es. `development.bdsgp2.org`): una passkey
registrata su un dominio **non** funziona su un altro. Le passkey di dev vanno
quindi registrate di nuovo in produzione.

## Requisiti

- HTTPS obbligatorio (le WebAuthn non funzionano su HTTP, tranne `localhost`).
- Browser/dispositivo con autenticatore di piattaforma (Touch ID, Face ID,
  Windows Hello, impronta Android).
- L'utente deve essere `active` in Directus.

## Flussi

### Registrazione (utente già loggato)

1. L'utente apre **Sicurezza** (`/sicurezza`), indica un nome per il
   dispositivo e tocca **Registra dispositivo**.
2. Il browser chiede l'impronta/Face ID e crea la passkey.
3. La credenziale è salvata sul server e compare nell'elenco dispositivi.

### Login

1. L'utente inserisce l'email (viene ricordata sul dispositivo) e tocca
   **Accedi con impronta / Face ID**.
2. Il server restituisce le credenziali ammesse per quell'account.
3. Il browser verifica l'impronta e restituisce l'asserzione.
4. Il server verifica, aggiorna il contatore e crea la sessione; il frontend
   ottiene un access token via refresh.

### Recupero

- Password e reset password Directus restano disponibili.
- Un dispositivo perso si rimuove da **Sicurezza** (se l'utente ha ancora un
  altro accesso) oppure dall'admin su Directus (`auth_data.webauthn`).
- Non esistono dispositivi condivisi: ogni passkey è personale.

## Sicurezza

- `userVerification: 'required'` e `authenticatorAttachment: 'platform'`.
- Origini validate contro l'allowlist; `RP ID` derivato dall'origine.
- Challenge monouso con scadenza, firmata e confrontata in tempo costante.
- Contatore della credenziale aggiornato a ogni login.
- Massimo 10 dispositivi per account.
- Nessun dato biometrico lascia il dispositivo: viaggia solo la chiave pubblica.
- Le API autenticate non vengono mai messe in cache dal service worker.

## PWA

`vite-plugin-pwa` genera manifest, icone e service worker (`generateSW`):

- `manifest.webmanifest` con nome, tema, icone 192/512 e maskable;
- precache della shell; `/api`, `/banco-api` e host `api*` in `NetworkOnly`;
- registrazione automatica (`registerType: 'autoUpdate'`).

L'app installata usa lo stesso codice e le stesse passkey della web app. Su iOS
le passkey nella PWA richiedono iOS 16.4+.

## Test

- Unit: `tests/unit/session.spec.js`, `tests/unit/auth.store.spec.js`,
  `tests/unit/webauthn.spec.js`, `tests/unit/webauthn-server.spec.js`.
- E2E: `tests/e2e/passkeys.spec.js` usa l'autenticatore virtuale Chromium
  (CDP) e passa solo dalla UI (registrazione, login, rimozione).
- E2E PWA: `tests/e2e/pwa.spec.js` verifica manifest, icone e service worker.

```bash
# Sviluppo locale (Vite :9030 + Directus :8057)
E2E_BASE_URL=http://localhost:9030 npx playwright test tests/e2e/passkeys.spec.js

# PWA: build e preview
npm run build:dev
npx vite preview --port 9031
E2E_BASE_URL=http://127.0.0.1:9031 npx playwright test tests/e2e/pwa.spec.js
```

## Deploy

1. Installare le dipendenze dell'estensione **prima** di avviare Directus (in
   produzione `directus/extensions` è montata read-only):

   ```bash
   cd directus/extensions/banco-api && npm ci --omit=dev
   ```

2. Assicurarsi che CORS/WebAuthn includano l'origine del sito:
   `CORS_ORIGIN` (o `WEBAUTHN_ALLOWED_ORIGINS`) deve contenere
   `https://volontari.bdsgp2.org` in produzione e
   `https://development.bdsgp2.org` in dev.
3. Pubblicare la SPA con `npm run release:dev` / `release:prod`: il deploy FTP
   carica anche `manifest.webmanifest`, `sw.js`, icone e `.htaccess`.
4. Verificare che `http://` reindirizzi a `https://` (servizio worker e
   WebAuthn richiedono HTTPS).

## Limiti noti

- App nativa (Capacitor) non ancora implementata: richiederà la configurazione
  degli asset link/associated domains per condividere le passkey del dominio.
- Le passkey sono legate al dominio: nessuna migrazione automatica dev → prod.
- Il login con passkey richiede l'email dell'account (non è ancora
  usernameless/discoverable).
