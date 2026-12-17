# Sicurezza e privacy

## Dati

Il prototipo usa solo dati finti. Non inserire nomi, indirizzi, telefoni, ISEE, documenti o altri dati reali nel repository.

## Ruoli

Tre livelli applicativi, calcolati lato server da ruolo e policy Directus:

| Livello | Ruolo Directus | Accesso |
|---|---|---|
| `volontario` | `Volontario` | solo link pubblico, `/staff/me` e passkey |
| `manager` | `Manager` | distribuzione, prenotazioni, assistiti, volontari (inclusi creazione e scollegamento account), assegnazioni |
| `admin` | `Admin`, `Administrator` | tutta l'app: calendario, volontari, utenti, statistiche |

- `volontario < manager < admin`; ogni endpoint staff richiede il livello
  minimo e risponde `403` con `{ "message": "Permessi insufficienti." }` se
  insufficiente, `401` se non autenticato.
- I ruoli/policy `Volontario`, `Manager`, `Admin` hanno `app_access = false` e
  `admin_access = false`: non possono entrare in Directus Studio. Sono creati
  da `scripts/bootstrap-roles.mjs` (idempotente).
- Il ruolo `Administrator` esistente non viene modificato e vale come `admin`
  lato API.
- Ogni policy ha solo la lettura del proprio utente su `directus_users`
  (filtro `$CURRENT_USER`, campi minimi). Nessun altro permesso Directus è
  concesso a questi ruoli.
- I volontari restano anagrafiche separate dagli utenti Directus: il
  collegamento è `volontari.user_id`.
- Lo scollegamento dell’account (`unlink-account`) è consentito anche al
  `manager`; l’eliminazione di volontari e assistiti resta riservata ad
  `admin`. Le associazioni volontario ↔ famiglia sono gestibili da manager e
  admin, da entrambi i lati (scheda volontario e scheda famiglia).
- La pagina **Impostazioni** e gli endpoint `/staff/settings` sono riservati ad
  `admin`: modificano destinatari, impostazioni pubbliche e contenuti email.
  Host, utente e password SMTP restano solo in `.env.prod`.
- Il livello non viene mai deciso dal client: ruoli e policy sono letti a ogni
  richiesta autenticata.

## Link pubblico

- Unico per il banco, revocabile.
- Mostra solo slot e la propria prenotazione.
- Primo accesso con email; se non censita, volontario `da_verificare` + notifica admin.
- Rate limiting da aggiungere prima della produzione.
- Considerare captcha/verifica email se arriva spam.

## Dati sensibili

Documenti (ISEE, carta d'identità, visita) saranno in una fase successiva:
- file privati;
- URL firmati;
- permessi per ruolo;
- retention definita;
- audit accessi.

## Accesso staff

- Al primo accesso gli account creati dall'admin devono cambiare la password
  (`must_change_password`).
- Regole: almeno 8 caratteri e una maiuscola.
- Finché il flag è attivo, le API staff rispondono `403` salvo `/staff/me` e
  `/staff/me/password`.
- Gli account Directus `Administrator` non vengono forzati automaticamente.

- Login email+password Directus come fallback.
- Passkey (impronta/Face ID) per lo staff: dettagli in
  [`docs/passkeys.md`](./passkeys.md).
- Sessione: access token 15 minuti + refresh token 30 giorni (sliding).
- Recupero password e rimozione passkey da Directus/admin.
- La creazione utenti (`POST /staff/users`) richiede livello `admin`, password
  minima 8 caratteri e usa `UsersService` con hashing Directus.
- Anche gli account Directus `Administrator` sono gestibili dalla pagina Utenti.
  Cambiando livello perdono l'accesso a Directus Studio; l'app impedisce di
  declassare l'ultimo amministratore Directus attivo.
- Il cambio livello (`PATCH /staff/users/:id/level`) non può rimuovere l'ultimo
  admin applicativo attivo, incluso l'auto-degrado.

## Produzione

- HTTPS.
- MFA admin.
- Directus Studio non esposto pubblicamente a tutti.
- Backup cifrati.
- Nessun segreto nel repository.
