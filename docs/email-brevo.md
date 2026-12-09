# Email transazionali con Brevo

## Architettura

- Directus invia le email tramite `MailService`.
- In produzione il trasporto è **SMTP Brevo**: `smtp-relay.brevo.com`.
- Ogni tentativo viene registrato in `notifiche_email` con stato:
  - `simulata`: SMTP non configurato (sviluppo);
  - `inviata`: Brevo ha accettato il messaggio;
  - `errore`: invio fallito; il dettaglio va nei log Directus.
- La casella `info@bdsgp2.org` resta su Net-sons: Brevo serve solo a inviare,
  le risposte arrivano alla casella Net-sons.

## Configurazione Brevo

1. In Brevo, sezione **Senders & IP → Domains**, aggiungere e verificare
   `bdsgp2.org` (oppure un sottodominio dedicato, es. `mail.bdsgp2.org`).
2. Copiare i record DNS mostrati da Brevo e aggiungerli su Net-sons:
   - **SPF**: un solo record TXT per il dominio. Se esiste già, aggiungere
     `include:spf.brevo.com` all'interno dello stesso record, senza creare un
     secondo SPF.
   - **DKIM**: record CNAME forniti da Brevo.
   - **DMARC** consigliato: `v=DMARC1; p=none; rua=mailto:info@bdsgp2.org`.
3. Attendere la verifica del dominio in Brevo.
4. In **SMTP & API → SMTP**, generare una chiave SMTP.

## Variabili in `.env.prod`

```env
EMAIL_TRANSPORT=smtp
EMAIL_SMTP_HOST=smtp-relay.brevo.com
EMAIL_SMTP_PORT=587
EMAIL_SMTP_SECURE=false
EMAIL_SMTP_USER=login-brevo
EMAIL_SMTP_PASSWORD=<SMTP_KEY_BREVO>
EMAIL_FROM=info@bdsgp2.org
```

Non committare questi valori. Dopo la modifica riavviare Directus:

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml restart directus
```

Alternative: porta `465` con `EMAIL_SMTP_SECURE=true` se il provider la richiede.

## Alternativa: SMTP Net-sons

Se non si vogliono aggiungere i record DNS Brevo, si può usare direttamente
l'SMTP della casella Net-sons:

```env
EMAIL_TRANSPORT=smtp
EMAIL_SMTP_HOST=hostingweb47.netsons.net
EMAIL_SMTP_PORT=465
EMAIL_SMTP_SECURE=true
EMAIL_SMTP_USER=info@bdsgp2.org
EMAIL_SMTP_PASSWORD=<PASSWORD_CASELLA_NETSONS>
EMAIL_FROM=info@bdsgp2.org
```

Vantaggi: nessuna verifica dominio, configurazione immediata.
Svantaggi: la password è quella della casella (accesso più ampio di una chiave
SMTP Brevo), deliverability e limiti dipendono dall'hosting condiviso.

Consiglio: partire con Net-sons solo se serve andare online subito; passare a
Brevo quando possibile, senza modificare il codice.

## Test

Con token admin:

```bash
curl -sS -X POST https://api.bdsgp2.org/banco-api/staff/email/test \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"to":"info@bdsgp2.org"}'
```

Risposta attesa:

```json
{ "configured": true, "sent": true, "simulated": false, "message": "Email di test inviata." }
```

Controllare anche:

- ricezione nella casella indicata;
- record in `notifiche_email` con stato `inviata`;
- log Directus in caso di `errore`.

## Problemi comuni

- **535 authentication failed**: chiave SMTP errata o utente SMTP sbagliato.
- **Sender not verified**: dominio o mittente non verificati in Brevo.
- **Email in spam**: SPF multipli, DKIM assente o DMARC non configurato.
- **Timeout**: porta 587 bloccata dall'host; provare 465 con `EMAIL_SMTP_SECURE=true`.
- **Stato simulata in produzione**: `EMAIL_TRANSPORT` non è `smtp` o manca
  `EMAIL_FROM`; il container non ha ricevuto il nuovo `.env.prod`.

## Sviluppo

In development non impostare `EMAIL_TRANSPORT`: le email restano simulate e
vengono registrate in `notifiche_email` con stato `simulata`.
