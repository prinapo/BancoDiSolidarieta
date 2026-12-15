import {
  addDays,
  isUuid,
  makeService,
  normalizeTime,
  notifyEmail,
  readAll,
  readSettings,
  requireLevel,
  sendError,
  todayRome,
} from '../shared.js';
import { renderNotification } from '../notifications.js';
import {
  eventColorFor,
  findEventOverlap,
  validateEventFields,
} from '../event-helpers.js';

export default function registerStaffEventRoutes(router, context, route) {
  // ------------------------------------------ GET /staff/events
  router.get(
    '/staff/events',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const [events, signups] = await Promise.all([
        readAll(context, schema, 'eventi_calendario'),
        readAll(context, schema, 'iscrizioni_eventi'),
      ]);
      const byEvent = new Map();
      for (const signup of signups) {
        if (!byEvent.has(signup.evento)) byEvent.set(signup.evento, []);
        byEvent.get(signup.evento).push(signup);
      }
      const minDate = addDays(todayRome(), -30);
      res.json({
        events: events
          .filter((event) => event.data >= minDate)
          .sort((a, b) =>
            `${a.data} ${normalizeTime(a.ora_inizio)}`.localeCompare(`${b.data} ${normalizeTime(b.ora_inizio)}`),
          )
          .map((event) => ({
            id: event.id,
            titolo: event.titolo,
            tipo: event.tipo || 'altro',
            data: event.data,
            ora_inizio: normalizeTime(event.ora_inizio),
            ora_fine: event.ora_fine ? normalizeTime(event.ora_fine) : null,
            colore: event.colore || '',
            luogo: event.luogo || null,
            descrizione: event.descrizione || null,
            attivo: event.attivo !== false,
            iscritti: (byEvent.get(event.id) || []).length,
            partecipanti: (byEvent.get(event.id) || [])
              .sort((a, b) => String(a.email).localeCompare(String(b.email)))
              .map((signup) => ({
                id: signup.id,
                email: signup.email,
                nome: signup.nome || null,
                date_created: signup.date_created || null,
              })),
          })),
      });
    }),
  );

  // ------------------------------------------ POST /staff/events
  router.post(
    '/staff/events',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const titolo = String(req.body?.titolo || '').trim();
      const tipo = String(req.body?.tipo || 'altro').trim();
      const data = String(req.body?.data || '').trim();
      const oraInizio = normalizeTime(req.body?.ora_inizio);
      const oraFine = req.body?.ora_fine ? normalizeTime(req.body.ora_fine) : null;
      const colore = String(req.body?.colore || '').trim();
      const luogo = req.body?.luogo ? String(req.body.luogo).trim() : null;
      const descrizione = req.body?.descrizione ? String(req.body.descrizione).trim() : null;

      const validationError = validateEventFields({ titolo, tipo, data, oraInizio, oraFine });
      if (validationError) return sendError(res, 400, validationError);

      const existingEvents = await readAll(context, schema, 'eventi_calendario', {
        filter: { data: { _eq: data } },
      });
      if (findEventOverlap(existingEvents, { data, oraInizio, oraFine })) {
        return sendError(res, 409, 'Esiste già un evento concomitante in questa fascia oraria.');
      }

      // Solo gli eventi "altro" possono avere un colore personalizzato.
      // Per gli altri tipi il colore arriva dal tema (CSS) in base al tipo.
      const finalColor = eventColorFor(tipo, colore);
      const event = await makeService(context, schema, 'eventi_calendario').readOne(
        await makeService(context, schema, 'eventi_calendario').createOne({
          titolo,
          tipo,
          data,
          ora_inizio: oraInizio,
          ora_fine: oraFine,
          colore: finalColor,
          luogo,
          descrizione,
          attivo: true,
        }),
      );

      res.status(201).json({
        message: 'Evento creato.',
        event: {
          id: event.id,
          titolo: event.titolo,
          tipo: event.tipo,
          data: event.data,
          ora_inizio: normalizeTime(event.ora_inizio),
          ora_fine: event.ora_fine ? normalizeTime(event.ora_fine) : null,
          colore: event.colore || '',
          luogo: event.luogo,
          descrizione: event.descrizione,
          attivo: event.attivo !== false,
          iscritti: 0,
          partecipanti: [],
        },
      });
    }),
  );

  // ---------------------------------------- PATCH /staff/events/:id
  router.patch(
    '/staff/events/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'event_id non valido.');

      const events = makeService(context, schema, 'eventi_calendario');
      let current;
      try {
        current = await events.readOne(id);
      } catch {
        return sendError(res, 404, 'Evento non trovato.');
      }

      const titolo = req.body?.titolo === undefined ? current.titolo : String(req.body.titolo || '').trim();
      const tipo = req.body?.tipo === undefined ? current.tipo || 'altro' : String(req.body.tipo || 'altro').trim();
      const data = req.body?.data === undefined ? current.data : String(req.body.data || '').trim();
      const oraInizio = normalizeTime(req.body?.ora_inizio ?? current.ora_inizio);
      const oraFine = req.body?.ora_fine === undefined
        ? (current.ora_fine ? normalizeTime(current.ora_fine) : null)
        : (req.body.ora_fine ? normalizeTime(req.body.ora_fine) : null);
      const colore = req.body?.colore === undefined ? current.colore || '' : String(req.body.colore || '').trim();
      const luogo = req.body?.luogo === undefined
        ? current.luogo || null
        : (req.body.luogo ? String(req.body.luogo).trim() : null);
      const descrizione = req.body?.descrizione === undefined
        ? current.descrizione || null
        : (req.body.descrizione ? String(req.body.descrizione).trim() : null);

      const validationError = validateEventFields({ titolo, tipo, data, oraInizio, oraFine });
      if (validationError) return sendError(res, 400, validationError);

      const signups = await readAll(context, schema, 'iscrizioni_eventi', {
        filter: { evento: { _eq: id } },
      });
      const timeChanged =
        data !== current.data ||
        normalizeTime(oraInizio) !== normalizeTime(current.ora_inizio) ||
        (oraFine || null) !== (current.ora_fine ? normalizeTime(current.ora_fine) : null);
      if (signups.length && timeChanged) {
        return sendError(res, 409, 'Evento con iscritti: data e orario non sono modificabili.');
      }

      const existingEvents = await readAll(context, schema, 'eventi_calendario', {
        filter: { data: { _eq: data } },
      });
      if (findEventOverlap(existingEvents, { id, data, oraInizio, oraFine })) {
        return sendError(res, 409, 'Esiste già un evento concomitante in questa fascia oraria.');
      }

      const finalColor = eventColorFor(tipo, colore);
      const event = await events.readOne(
        await events.updateOne(id, {
          titolo,
          tipo,
          data,
          ora_inizio: oraInizio,
          ora_fine: oraFine,
          colore: finalColor,
          luogo,
          descrizione,
        }),
      );

      res.json({
        message: 'Evento aggiornato.',
        event: {
          id: event.id,
          titolo: event.titolo,
          tipo: event.tipo,
          data: event.data,
          ora_inizio: normalizeTime(event.ora_inizio),
          ora_fine: event.ora_fine ? normalizeTime(event.ora_fine) : null,
          colore: event.colore || '',
          luogo: event.luogo || null,
          descrizione: event.descrizione || null,
          attivo: event.attivo !== false,
        },
      });
    }),
  );

  // --------------------------------------- DELETE /staff/events/:id
  router.delete(
    '/staff/events/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'event_id non valido.');

      const events = makeService(context, schema, 'eventi_calendario');
      try {
        await events.readOne(id);
      } catch {
        return sendError(res, 404, 'Evento non trovato.');
      }

      const signups = await readAll(context, schema, 'iscrizioni_eventi', {
        filter: { evento: { _eq: id } },
      });
      if (signups.length) {
        return sendError(res, 409, 'Evento con iscritti: non può essere eliminato.');
      }

      await events.deleteOne(id);
      res.json({ message: 'Evento eliminato.' });
    }),
  );

  // ---------------------------- DELETE /staff/events/:id/signups/:signupId
  router.delete(
    '/staff/events/:id/signups/:signupId',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const eventId = String(req.params?.id || '').trim();
      const signupId = String(req.params?.signupId || '').trim();
      if (!isUuid(eventId)) return sendError(res, 400, 'event_id non valido.');
      if (!isUuid(signupId)) return sendError(res, 400, 'signup_id non valido.');

      const signups = makeService(context, schema, 'iscrizioni_eventi');
      let signup;
      try {
        signup = await signups.readOne(signupId);
      } catch {
        return sendError(res, 404, 'Iscrizione non trovata.');
      }
      if (signup.evento !== eventId) return sendError(res, 404, 'Iscrizione non trovata.');
      await signups.deleteOne(signupId);
      res.json({ message: 'Iscrizione rimossa.' });
    }),
  );

  // ------------------------------------ POST /staff/events/:id/message
  router.post(
    '/staff/events/:id/message',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      const message = String(req.body?.message || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'event_id non valido.');
      if (!message) return sendError(res, 400, 'Il messaggio è obbligatorio.');

      const settings = await readSettings(context, schema);
      const rendered = renderNotification(settings, 'messaggio_evento', {
        nome_banco: settings.bankName,
      });
      const signups = await readAll(context, schema, 'iscrizioni_eventi', {
        filter: { evento: { _eq: id } },
      });
      let sent = 0;
      for (const signup of signups) {
        const ok = await notifyEmail(context, schema, {
          to: signup.email,
          subject: rendered.subject,
          body: message,
        });
        if (ok) sent += 1;
      }
      res.json({ message: 'Messaggi registrati.', sent });
    }),
  );

}
