# Sicurezza

## Segnalazioni

Non aprire una issue pubblica per vulnerabilità. Scrivi a `security@example.org` (da configurare) o contatta privatamente i maintainer.

## Regole

- Nessun dato reale nel repository.
- Nessun segreto nel repository.
- Il link pubblico è unico e revocabile.
- I file dei documenti sono privati.
- Accesso alla produzione solo agli amministratori.
- Backup cifrati e test di restore.

## Stato prototipo

Il prototipo usa dati finti e non è pronto per dati reali finché non sono completati:
- permessi Directus per ruolo;
- rate limiting sul link pubblico;
- SMTP reale;
- backup automatici;
- revisione GDPR.
