# Sicurezza e privacy

## Dati

Il prototipo usa solo dati finti. Non inserire nomi, indirizzi, telefoni, ISEE, documenti o altri dati reali nel repository.

## Ruoli

- Admin: configurazione, utenti, tutto.
- Staff/coordinatore: assistiti, calendario, prenotazioni, statistiche.
- Volontario distribuzione: solo turno corrente e check-in.
- Volontario famiglia: solo assistiti assegnati.
- Pubblico: solo link prenotazione, senza nomi di altri.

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

## Produzione

- HTTPS.
- MFA admin.
- Directus Studio non esposto pubblicamente a tutti.
- Backup cifrati.
- Nessun segreto nel repository.
