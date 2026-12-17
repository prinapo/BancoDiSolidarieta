import {
  addDays,
  bookingFamilyIds,
  buildOccurrences,
  dateLabel,
  diffDays,
  isUuid,
  isValidDate,
  isValidTime,
  lastDeliveryByAssistito,
  makeService,
  normalizeTime,
  readAll,
  readSettings,
  requireLevel,
  sendError,
  todayRome,
} from '../shared.js';

const APERTURA_FIELDS = [
  'nome',
  'giorni_settimana',
  'intervallo_settimane',
  'data_inizio',
  'data_fine',
  'ora_inizio',
  'ora_fine',
  'slot_minuti',
  'max_per_slot',
  'attivo',
];

const ECCEZIONE_FIELDS = [
  'calendario',
  'data_originale',
  'tipo',
  'nuova_data',
  'nuova_ora_inizio',
  'nuova_ora_fine',
  'note',
];

const TIPI_ECCEZIONE = ['cancellata', 'spostata', 'straordinaria'];

function pick(body, fields) {
  const payload = {};
  for (const field of fields) {
    if (body?.[field] !== undefined) payload[field] = body[field];
  }
  return payload;
}

export default function registerStaffAdminRoutes(router, context, route) {
  // ------------------------------------------ GET /staff/assistiti
  router.get(
    '/staff/assistiti',
    route(async (req, res) => {
      const access = requireLevel(req, res, 'manager');
      if (!access) return;
      const schema = await context.getSchema();
      const today = todayRome();
      const [assistiti, consegne] = await Promise.all([
        readAll(context, schema, 'assistiti', { sort: ['codice'] }),
        readAll(context, schema, 'consegne'),
      ]);
      const lastDelivery = lastDeliveryByAssistito(consegne);

      // Manager e admin possono correggere l'anagrafica dalla pagina Assistiti.
      const full = true;

      res.json({
        assistiti: assistiti.map((assistito) => {
          const last = lastDelivery.get(assistito.id) || null;
          const days = last ? diffDays(last, today) : null;
          const base = {
            id: assistito.id,
            codice: assistito.codice,
            nome_referente: assistito.nome_referente,
            tipo: assistito.tipo,
            stato: assistito.stato,
            ultimo_ritiro: last,
            giorni_da_ultimo_ritiro: days,
            da_ricontattare: assistito.stato === 'attivo' && (!last || days > 21),
          };
          if (!full) return base;
          return {
            ...base,
            indirizzo: assistito.indirizzo ?? null,
            telefono: assistito.telefono ?? null,
            note: assistito.note ?? null,
            codice_fascicolo: assistito.codice_fascicolo ?? null,
            codice_fiscale: assistito.codice_fiscale ?? null,
            data_nascita: assistito.data_nascita ?? null,
            luogo_nascita: assistito.luogo_nascita ?? null,
            sesso: assistito.sesso ?? null,
            ufficiale: Boolean(assistito.ufficiale),
          };
        }),
      });
    }),
  );

  // ------------------------------------- POST /staff/assistiti
  router.post(
    '/staff/assistiti',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const body = req.body || {};

      const codice = String(body.codice ?? '').trim();
      if (!codice) return sendError(res, 400, 'Il codice è obbligatorio.');
      if (codice.length > 50) return sendError(res, 400, 'Codice troppo lungo (max 50).');

      const nome = String(body.nome_referente ?? '').trim();
      if (!nome) return sendError(res, 400, 'Il nome del referente è obbligatorio.');
      if (nome.length > 255) return sendError(res, 400, 'Nome referente troppo lungo (max 255).');

      const tipo = String(body.tipo ?? 'famiglia').trim();
      if (!['famiglia', 'singolo'].includes(tipo)) {
        return sendError(res, 400, 'Tipo non valido (famiglia, singolo).');
      }
      const stato = String(body.stato ?? 'attivo').trim();
      if (!['attivo', 'sospeso', 'terminato'].includes(stato)) {
        return sendError(res, 400, 'Stato non valido (attivo, sospeso, terminato).');
      }

      const indirizzo = body.indirizzo == null ? null : String(body.indirizzo).trim() || null;
      if (indirizzo && indirizzo.length > 255) {
        return sendError(res, 400, 'Indirizzo troppo lungo (max 255).');
      }
      const telefono = body.telefono == null ? null : String(body.telefono).trim() || null;
      if (telefono && telefono.length > 50) {
        return sendError(res, 400, 'Telefono troppo lungo (max 50).');
      }
      const note = body.note == null ? null : String(body.note).trim() || null;
      const cf = body.codice_fiscale == null ? '' : String(body.codice_fiscale).trim().toUpperCase();
      if (cf && cf.length > 16) {
        return sendError(res, 400, 'Codice fiscale troppo lungo (max 16).');
      }
      const dataNascita = body.data_nascita == null ? '' : String(body.data_nascita).trim();
      if (dataNascita && !isValidDate(dataNascita)) {
        return sendError(res, 400, 'Data di nascita non valida.');
      }
      const luogoNascita = body.luogo_nascita == null ? null : String(body.luogo_nascita).trim() || null;
      if (luogoNascita && luogoNascita.length > 100) {
        return sendError(res, 400, 'Luogo di nascita troppo lungo (max 100).');
      }
      const sesso = body.sesso == null ? null : String(body.sesso).trim() || null;
      if (sesso && sesso.length > 20) return sendError(res, 400, 'Sesso troppo lungo (max 20).');

      const existing = await readAll(context, schema, 'assistiti');
      const codeKey = codice.toLowerCase();
      if (existing.some((item) => String(item.codice || '').trim().toLowerCase() === codeKey)) {
        return sendError(res, 409, 'Esiste già un assistito con questo codice.');
      }
      if (cf && existing.some((item) => String(item.codice_fiscale || '').trim().toUpperCase() === cf)) {
        return sendError(res, 409, 'Esiste già un assistito con questo codice fiscale.');
      }

      const service = makeService(context, schema, 'assistiti');
      let createdId;
      try {
        createdId = await service.createOne({
          codice,
          nome_referente: nome,
          tipo,
          stato,
          indirizzo,
          telefono,
          note,
          codice_fiscale: cf || null,
          data_nascita: dataNascita || null,
          luogo_nascita: luogoNascita,
          sesso,
          ufficiale: Boolean(body.ufficiale),
        });
      } catch (error) {
        const message = String(error?.message || '');
        if (error?.code === 'RECORD_NOT_UNIQUE' || /unique|duplicate/i.test(message)) {
          return sendError(res, 409, 'Esiste già un assistito con questo codice o codice fiscale.');
        }
        throw error;
      }

      const assistito = await service.readOne(createdId);
      res.status(201).json({ message: 'Assistito creato.', assistito });
    }),
  );

  // ------------------------------------ DELETE /staff/assistiti/:id
  router.delete(
    '/staff/assistiti/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'assistito_id non valido.');

      const assistiti = makeService(context, schema, 'assistiti');
      try {
        await assistiti.readOne(id);
      } catch {
        return sendError(res, 404, 'Assistito non trovato.');
      }

      const [prenotazioni, consegne] = await Promise.all([
        readAll(context, schema, 'prenotazioni'),
        readAll(context, schema, 'consegne', { filter: { assistito: { _eq: id } } }),
      ]);
      const linkedBooking = prenotazioni.some((booking) =>
        bookingFamilyIds(booking).includes(id),
      );
      if (linkedBooking || consegne.length) {
        return sendError(
          res,
          409,
          'La famiglia ha prenotazioni o consegne collegate e non può essere eliminata.',
        );
      }

      await assistiti.deleteOne(id);
      res.json({ message: 'Assistito eliminato.' });
    }),
  );

  // ------------------------------------ PATCH /staff/assistiti/:id
  router.patch(
    '/staff/assistiti/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'assistito_id non valido.');

      const body = req.body || {};
      const payload = {};

      if (body.nome_referente !== undefined) {
        const nome = String(body.nome_referente || '').trim();
        if (!nome) return sendError(res, 400, 'Il nome del referente è obbligatorio.');
        if (nome.length > 255) return sendError(res, 400, 'Nome referente troppo lungo (max 255).');
        payload.nome_referente = nome;
      }
      if (body.tipo !== undefined) {
        const tipo = String(body.tipo || '').trim();
        if (!['famiglia', 'singolo'].includes(tipo)) {
          return sendError(res, 400, 'Tipo non valido (famiglia, singolo).');
        }
        payload.tipo = tipo;
      }
      if (body.stato !== undefined) {
        const stato = String(body.stato || '').trim();
        if (!['attivo', 'sospeso', 'terminato'].includes(stato)) {
          return sendError(res, 400, 'Stato non valido (attivo, sospeso, terminato).');
        }
        payload.stato = stato;
      }
      if (body.indirizzo !== undefined) {
        const indirizzo = body.indirizzo == null ? null : String(body.indirizzo).trim() || null;
        if (indirizzo && indirizzo.length > 255) {
          return sendError(res, 400, 'Indirizzo troppo lungo (max 255).');
        }
        payload.indirizzo = indirizzo;
      }
      if (body.telefono !== undefined) {
        const telefono = body.telefono == null ? null : String(body.telefono).trim() || null;
        if (telefono && telefono.length > 50) {
          return sendError(res, 400, 'Telefono troppo lungo (max 50).');
        }
        payload.telefono = telefono;
      }
      if (body.note !== undefined) {
        payload.note = body.note == null ? null : String(body.note).trim() || null;
      }
      if (body.codice_fiscale !== undefined) {
        const cf = body.codice_fiscale == null ? '' : String(body.codice_fiscale).trim().toUpperCase();
        if (cf && cf.length > 16) {
          return sendError(res, 400, 'Codice fiscale troppo lungo (max 16).');
        }
        payload.codice_fiscale = cf || null;
      }
      if (body.data_nascita !== undefined) {
        const data = body.data_nascita == null ? '' : String(body.data_nascita).trim();
        if (data && !isValidDate(data)) return sendError(res, 400, 'Data di nascita non valida.');
        payload.data_nascita = data || null;
      }
      if (body.luogo_nascita !== undefined) {
        const luogo = body.luogo_nascita == null ? null : String(body.luogo_nascita).trim() || null;
        if (luogo && luogo.length > 100) {
          return sendError(res, 400, 'Luogo di nascita troppo lungo (max 100).');
        }
        payload.luogo_nascita = luogo;
      }
      if (body.sesso !== undefined) {
        const sesso = body.sesso == null ? null : String(body.sesso).trim() || null;
        if (sesso && sesso.length > 20) return sendError(res, 400, 'Sesso troppo lungo (max 20).');
        payload.sesso = sesso;
      }

      if (!Object.keys(payload).length) return sendError(res, 400, 'Nessun campo da aggiornare.');

      const service = makeService(context, schema, 'assistiti');
      try {
        await service.readOne(id);
      } catch {
        return sendError(res, 404, 'Assistito non trovato.');
      }

      try {
        await service.updateOne(id, payload);
      } catch (error) {
        const message = String(error?.message || '');
        if (error?.code === 'RECORD_NOT_UNIQUE' || /unique|duplicate/i.test(message)) {
          return sendError(res, 409, 'Esiste già un assistito con questo codice fiscale.');
        }
        throw error;
      }

      const assistito = await service.readOne(id);
      res.json({ message: 'Assistito aggiornato.', assistito });
    }),
  );

  // --------------------------------- GET /staff/assistiti/:id/history
  router.get(
    '/staff/assistiti/:id/history',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'assistito_id non valido.');

      const [prenotazioni, consegne] = await Promise.all([
        readAll(context, schema, 'prenotazioni', {
          filter: { assistito: { _eq: id } },
          sort: ['-data'],
          limit: 30,
        }),
        readAll(context, schema, 'consegne', {
          filter: { assistito: { _eq: id } },
          sort: ['-data'],
          limit: 30,
        }),
      ]);

      res.json({
        prenotazioni: prenotazioni.map((item) => ({
          id: item.id,
          data: item.data,
          ora_inizio: normalizeTime(item.ora_inizio),
          ora_fine: normalizeTime(item.ora_fine),
          stato: item.stato,
          canale: item.canale ?? null,
          note: item.note ?? null,
        })),
        consegne: consegne.map((item) => ({
          id: item.id,
          data: item.data,
          esito: item.esito,
          motivo: item.motivo ?? null,
          operatore: item.operatore ?? null,
          ritirato_da: item.ritirato_da ?? null,
          delegato: Boolean(item.delegato),
          note: item.note ?? null,
        })),
      });
    }),
  );

  // ------------------------------------------- GET /staff/calendar
  router.get(
    '/staff/calendar',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const today = todayRome();
      const settings = await readSettings(context, schema);
      const [calendars, exceptions, bookings] = await Promise.all([
        readAll(context, schema, 'calendario_aperture'),
        readAll(context, schema, 'eccezioni_calendario', { sort: ['data_originale'] }),
        readAll(context, schema, 'prenotazioni', {
          filter: { stato: { _in: ['attiva', 'da_associare'] } },
        }),
      ]);
      const bookingsByDate = {};
      for (const booking of bookings) {
        bookingsByDate[booking.data] = (bookingsByDate[booking.data] || 0) + 1;
      }
      const upcoming = buildOccurrences(
        calendars.filter((calendar) => calendar.attivo !== false),
        exceptions,
        today,
        addDays(today, settings.visibilityDays),
      ).map((occurrence) => ({
        date: occurrence.date,
        label: dateLabel(occurrence.date),
        start: occurrence.start,
        end: occurrence.end,
        nome: occurrence.nome,
        slot_minuti: occurrence.slot,
        max_per_slot: occurrence.max,
      }));

      res.json({ calendars, exceptions, upcoming, bookings_by_date: bookingsByDate });
    }),
  );

  // -------------------------------- POST /staff/calendar/aperture
  router.post(
    '/staff/calendar/aperture',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const body = req.body || {};
      const nome = String(body.nome || '').trim();
      const giorni = String(body.giorni_settimana || '').trim();
      const dataInizio = String(body.data_inizio || '').trim();
      const oraInizio = normalizeTime(body.ora_inizio);
      const oraFine = normalizeTime(body.ora_fine);

      if (!nome) return sendError(res, 400, 'Il nome è obbligatorio.');
      if (!giorni) return sendError(res, 400, 'Seleziona almeno un giorno della settimana.');
      if (!isValidDate(dataInizio)) return sendError(res, 400, 'Data di inizio non valida.');
      if (body.data_fine && !isValidDate(String(body.data_fine))) {
        return sendError(res, 400, 'Data di fine non valida.');
      }
      if (!isValidTime(oraInizio) || !isValidTime(oraFine)) {
        return sendError(res, 400, 'Orario non valido (formato HH:mm).');
      }

      const payload = {
        ...pick(body, APERTURA_FIELDS),
        nome,
        giorni_settimana: giorni,
        data_inizio: dataInizio,
        ora_inizio: oraInizio,
        ora_fine: oraFine,
      };
      const service = makeService(context, schema, 'calendario_aperture');
      const createdId = await service.createOne(payload);
      const apertura = await service.readOne(createdId);
      res.status(201).json({ message: 'Apertura creata.', aperture: apertura });
    }),
  );

  // ----------------------------- PATCH /staff/calendar/aperture/:id
  router.patch(
    '/staff/calendar/aperture/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'apertura_id non valido.');

      const body = req.body || {};
      const payload = pick(body, APERTURA_FIELDS);
      if (payload.giorni_settimana !== undefined && !String(payload.giorni_settimana).trim()) {
        return sendError(res, 400, 'Seleziona almeno un giorno della settimana.');
      }
      if (payload.data_inizio !== undefined && !isValidDate(String(payload.data_inizio))) {
        return sendError(res, 400, 'Data di inizio non valida.');
      }
      if (payload.data_fine && !isValidDate(String(payload.data_fine))) {
        return sendError(res, 400, 'Data di fine non valida.');
      }
      if (payload.ora_inizio !== undefined) payload.ora_inizio = normalizeTime(payload.ora_inizio);
      if (payload.ora_fine !== undefined) payload.ora_fine = normalizeTime(payload.ora_fine);
      if (payload.ora_inizio !== undefined && !isValidTime(payload.ora_inizio)) {
        return sendError(res, 400, 'Orario di inizio non valido.');
      }
      if (payload.ora_fine !== undefined && !isValidTime(payload.ora_fine)) {
        return sendError(res, 400, 'Orario di fine non valido.');
      }
      if (payload.nome !== undefined) {
        payload.nome = String(payload.nome || '').trim();
        if (!payload.nome) return sendError(res, 400, 'Il nome è obbligatorio.');
      }
      if (!Object.keys(payload).length) return sendError(res, 400, 'Nessun campo da aggiornare.');

      const service = makeService(context, schema, 'calendario_aperture');
      try {
        await service.readOne(id);
      } catch {
        return sendError(res, 404, 'Apertura non trovata.');
      }
      await service.updateOne(id, payload);
      const apertura = await service.readOne(id);
      res.json({ message: 'Apertura aggiornata.', aperture: apertura });
    }),
  );

  // ------------------------------- POST /staff/calendar/exceptions
  router.post(
    '/staff/calendar/exceptions',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const body = req.body || {};
      const calendario = String(body.calendario || '').trim();
      const dataOriginale = String(body.data_originale || '').trim();
      const tipo = String(body.tipo || '').trim();

      if (!isUuid(calendario)) return sendError(res, 400, 'calendario_id non valido.');
      if (!isValidDate(dataOriginale)) return sendError(res, 400, 'Data originale non valida.');
      if (!TIPI_ECCEZIONE.includes(tipo)) return sendError(res, 400, 'Tipo di eccezione non valido.');
      if (body.nuova_data && !isValidDate(String(body.nuova_data))) {
        return sendError(res, 400, 'Nuova data non valida.');
      }
      if (body.nuova_ora_inizio && !isValidTime(normalizeTime(body.nuova_ora_inizio))) {
        return sendError(res, 400, 'Nuova ora di inizio non valida.');
      }
      if (body.nuova_ora_fine && !isValidTime(normalizeTime(body.nuova_ora_fine))) {
        return sendError(res, 400, 'Nuova ora di fine non valida.');
      }

      const payload = {
        ...pick(body, ECCEZIONE_FIELDS),
        calendario,
        data_originale: dataOriginale,
        tipo,
      };
      const service = makeService(context, schema, 'eccezioni_calendario');
      const createdId = await service.createOne(payload);
      const exception = await service.readOne(createdId);
      res.status(201).json({ message: 'Eccezione creata.', exception });
    }),
  );

  // ---------------------------- PATCH /staff/calendar/exceptions/:id
  router.patch(
    '/staff/calendar/exceptions/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'eccezione_id non valido.');

      const body = req.body || {};
      const payload = pick(body, ECCEZIONE_FIELDS);
      if (payload.calendario !== undefined && !isUuid(String(payload.calendario))) {
        return sendError(res, 400, 'calendario_id non valido.');
      }
      if (payload.data_originale !== undefined && !isValidDate(String(payload.data_originale))) {
        return sendError(res, 400, 'Data originale non valida.');
      }
      if (payload.tipo !== undefined && !TIPI_ECCEZIONE.includes(String(payload.tipo))) {
        return sendError(res, 400, 'Tipo di eccezione non valido.');
      }
      if (payload.nuova_data && !isValidDate(String(payload.nuova_data))) {
        return sendError(res, 400, 'Nuova data non valida.');
      }
      if (payload.nuova_ora_inizio) payload.nuova_ora_inizio = normalizeTime(payload.nuova_ora_inizio);
      if (payload.nuova_ora_fine) payload.nuova_ora_fine = normalizeTime(payload.nuova_ora_fine);
      if (!Object.keys(payload).length) return sendError(res, 400, 'Nessun campo da aggiornare.');

      const service = makeService(context, schema, 'eccezioni_calendario');
      try {
        await service.readOne(id);
      } catch {
        return sendError(res, 404, 'Eccezione non trovata.');
      }
      await service.updateOne(id, payload);
      const exception = await service.readOne(id);
      res.json({ message: 'Eccezione aggiornata.', exception });
    }),
  );

  // --------------------------- DELETE /staff/calendar/exceptions/:id
  router.delete(
    '/staff/calendar/exceptions/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'eccezione_id non valido.');

      const service = makeService(context, schema, 'eccezioni_calendario');
      try {
        await service.readOne(id);
      } catch {
        return sendError(res, 404, 'Eccezione non trovata.');
      }
      await service.deleteOne(id);
      res.json({ message: 'Eccezione eliminata.' });
    }),
  );

  // --------------------------------------------- GET /staff/stats
  router.get(
    '/staff/stats',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const today = todayRome();
      const [assistiti, volontari, prenotazioni, consegne, notifiche] = await Promise.all([
        readAll(context, schema, 'assistiti'),
        readAll(context, schema, 'volontari'),
        readAll(context, schema, 'prenotazioni'),
        readAll(context, schema, 'consegne'),
        readAll(context, schema, 'notifiche_email'),
      ]);

      const countBy = (rows, field) =>
        rows.reduce((accumulator, row) => {
          const key = row[field] || 'n/d';
          accumulator[key] = (accumulator[key] || 0) + 1;
          return accumulator;
        }, {});

      const lastDelivery = lastDeliveryByAssistito(consegne);
      const daRicontattare = assistiti.filter((assistito) => {
        if (assistito.stato !== 'attivo') return false;
        const last = lastDelivery.get(assistito.id);
        return !last || diffDays(last, today) > 21;
      }).length;

      res.json({
        assistiti: {
          totale: assistiti.length,
          per_stato: countBy(assistiti, 'stato'),
        },
        volontari: {
          totale: volontari.length,
          per_stato: countBy(volontari, 'stato'),
        },
        prenotazioni: {
          totale: prenotazioni.length,
          per_stato: countBy(prenotazioni, 'stato'),
          attive_future: prenotazioni.filter(
            (booking) => booking.stato === 'attiva' && booking.data >= today,
          ).length,
        },
        consegne: {
          totale: consegne.length,
          per_esito: countBy(consegne, 'esito'),
        },
        notifiche_email: { totale: notifiche.length },
        da_ricontattare: daRicontattare,
      });
    }),
  );
}
