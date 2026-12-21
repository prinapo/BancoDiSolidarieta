import {
  addDays,
  addMinutes,
  buildOccurrences,
  buildSlots,
  bookingFamilyIds,
  bookedMap,
  closestSuggestion,
  dateLabel,
  EMAIL,
  findActiveBookingsForVolunteer,
  findVolunteerByEmail,
  isUuid,
  isValidDate,
  isValidTime,
  parseDate,
  loadCalendarData,
  makeService,
  normalizeEmail,
  normalizeTime,
  notifyEmail,
  nowRomeMinutes,
  readAll,
  readSettings,
  sendError,
  serializeExistingBooking,
  timeToMinutes,
  todayRome,
  volunteerContext,
  volunteerFullName,
} from '../shared.js';
import {
  bookingFamilyNames,
  bookingVariables,
  buildBookingIcsAttachment,
  buildEventIcsAttachment,
  eventVariables,
  renderNotification,
} from '../notifications.js';

export default function registerPublicRoutes(router, context, route) {
  // -------------------------------------------------- GET /public/info
  // Espone solo nome banco e luogo di ritiro: nessun altro dato delle
  // impostazioni (email admin, slug, template, ecc.).
  router.get(
    '/public/info',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const settings = await readSettings(context, schema);
      res.json({
        bankName: settings.bankName || 'Banco di Solidarietà',
        pickupLocation: settings.pickupLocation || '',
      });
    }),
  );

  // -------------------------------------------------- GET /public/slots
  router.get(
    '/public/slots',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const settings = await readSettings(context, schema);
      const today = todayRome();
      const maxDate = addDays(today, settings.visibilityDays);
      const nowMinutes = nowRomeMinutes();
      const email = normalizeEmail(req.query.email);

      if (email && !EMAIL.test(email)) {
        return sendError(res, 400, 'Email non valida.');
      }

      let volunteer = null;
      let assigned = { assistiti: [], assignedIds: [] };
      let existing = null;

      if (email) {
        volunteer = await findVolunteerByEmail(context, schema, email);
        if (volunteer) {
          assigned = await volunteerContext(context, schema, volunteer);
          const activeBookings = await findActiveBookingsForVolunteer(
            context,
            schema,
            volunteer,
            assigned.assignedIds,
          );
          if (activeBookings.length) {
            const assistiti = await readAll(context, schema, 'assistiti');
            const byId = new Map(assistiti.map((assistito) => [assistito.id, assistito]));
            existing = serializeExistingBooking(
              activeBookings[0],
              byId.get(activeBookings[0].assistito),
              byId,
            );
          }
        }
      }

      const { calendars, exceptions } = await loadCalendarData(context, schema);
      const activeCalendars = calendars.filter((calendar) => calendar.attivo !== false);
      const occurrences = buildOccurrences(activeCalendars, exceptions, today, maxDate);
      const bookings = await readAll(context, schema, 'prenotazioni', {
        filter: { stato: { _in: ['attiva', 'da_associare'] } },
      });
      const slots = buildSlots(occurrences, bookedMap(bookings), today, nowMinutes);

      const days = new Map();
      for (const slot of slots) {
        if (!days.has(slot.date)) days.set(slot.date, []);
        days.get(slot.date).push({
          time: slot.time,
          end: slot.end,
          booked: slot.booked,
          max: slot.max,
          available: slot.available,
        });
      }

      res.json({
        days: [...days.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, daySlots]) => ({ date, label: dateLabel(date), slots: daySlots })),
        volunteer: volunteer
          ? {
              id: volunteer.id,
              email: volunteer.email,
              nome: volunteerFullName(volunteer),
              cognome: volunteer.cognome ?? null,
              nome_completo: volunteerFullName(volunteer),
              stato: volunteer.stato,
              assistiti: assigned.assistiti,
            }
          : null,
        existing_booking: existing,
      });
    }),
  );

  // ------------------------------------------ GET /public/calendar
  router.get(
    '/public/calendar',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const settings = await readSettings(context, schema);
      const today = todayRome();
      const maxDate = addDays(today, settings.visibilityDays);
      const nowMinutes = nowRomeMinutes();
      const email = normalizeEmail(req.query.email);
      if (email && !EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');

      const requestedMonth = String(req.query.month || '').trim();
      const month = /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : today.slice(0, 7);
      const from = `${month}-01`;
      const lastDate = parseDate(from);
      lastDate.setUTCMonth(lastDate.getUTCMonth() + 1);
      lastDate.setUTCDate(0);
      const to = lastDate.toISOString().slice(0, 10);

      const [calendarData, bookings, events, signups] = await Promise.all([
        loadCalendarData(context, schema),
        readAll(context, schema, 'prenotazioni', {
          filter: { stato: { _in: ['attiva', 'da_associare'] } },
        }),
        readAll(context, schema, 'eventi_calendario'),
        readAll(context, schema, 'iscrizioni_eventi'),
      ]);
      const activeCalendars = calendarData.calendars.filter((calendar) => calendar.attivo !== false);
      const occurrences = buildOccurrences(activeCalendars, calendarData.exceptions, from, to);
      const slots = buildSlots(occurrences, bookedMap(bookings), today, nowMinutes).map((slot) => {
        const bookable = slot.date >= today && slot.date <= maxDate;
        return {
          date: slot.date,
          time: slot.time,
          end: slot.end,
          booked: slot.booked,
          max: slot.max,
          bookable,
          available: Boolean(slot.available && bookable && slot.booked < slot.max),
        };
      });

      const signupsByEvent = new Map();
      for (const signup of signups) {
        if (!signupsByEvent.has(signup.evento)) signupsByEvent.set(signup.evento, []);
        signupsByEvent.get(signup.evento).push(signup);
      }

      const days = new Map();
      const dayFor = (date) => {
        if (!days.has(date)) days.set(date, { date, slots: [], events: [] });
        return days.get(date);
      };
      for (const slot of slots) dayFor(slot.date).slots.push(slot);
      for (const event of events.filter((item) => item.attivo !== false && item.data >= from && item.data <= to)) {
        const eventSignups = signupsByEvent.get(event.id) || [];
        dayFor(event.data).events.push({
          id: event.id,
          titolo: event.titolo,
          tipo: event.tipo || 'altro',
          data: event.data,
          ora_inizio: normalizeTime(event.ora_inizio),
          ora_fine: event.ora_fine ? normalizeTime(event.ora_fine) : null,
          colore: event.colore || '',
          luogo: event.luogo || null,
          descrizione: event.descrizione || null,
          iscritti: eventSignups.length,
          iscritto: Boolean(email && eventSignups.some((signup) => normalizeEmail(signup.email) === email)),
        });
      }

      res.json({
        month,
        today,
        maxDate,
        days: [...days.values()]
          .filter((day) => day.slots.length || day.events.length)
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((day) => ({
            ...day,
            slots: day.slots.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time)),
            events: day.events.sort((a, b) => timeToMinutes(a.ora_inizio) - timeToMinutes(b.ora_inizio)),
          })),
      });
    }),
  );

  // ------------------------------------------- POST /public/bookings
  router.post(
    '/public/bookings',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const settings = await readSettings(context, schema);
      const today = todayRome();
      const maxDate = addDays(today, settings.visibilityDays);
      const nowMinutes = nowRomeMinutes();

      const email = normalizeEmail(req.body?.email);
      const rawCodes =
        Array.isArray(req.body?.codici_assistiti) && req.body.codici_assistiti.length
          ? req.body.codici_assistiti
          : [req.body?.codice_assistito];
      const codici = [...new Set(rawCodes.map((value) => String(value || '').trim()).filter(Boolean))];
      const date = String(req.body?.date ?? '').trim();
      const time = normalizeTime(req.body?.time);

      if (!EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');
      if (!isValidDate(date)) return sendError(res, 400, 'Data non valida (formato YYYY-MM-DD).');
      if (!isValidTime(time)) return sendError(res, 400, 'Ora non valida (formato HH:mm).');
      if (date < today) return sendError(res, 409, 'La data è nel passato.');
      if (date > maxDate) return sendError(res, 409, 'La data è oltre la finestra di prenotazione.');

      const selectedAssistiti = [];
      if (codici.length) {
        const allAssistiti = await readAll(context, schema, 'assistiti');
        for (const codice of codici) {
          const assistito = allAssistiti.find((item) => item.codice === codice) || null;
          if (!assistito) return sendError(res, 400, 'Codice assistito non valido.');
          if (assistito.stato !== 'attivo') {
            return sendError(
              res,
              409,
              `L’assistito ${assistito.nome_referente || 'selezionato'} non è attivo e non può prenotare.`,
            );
          }
          selectedAssistiti.push(assistito);
        }
      }
      const assistito = selectedAssistiti[0] || null;

      const { calendars, exceptions } = await loadCalendarData(context, schema);
      const activeCalendars = calendars.filter((calendar) => calendar.attivo !== false);
      const occurrences = buildOccurrences(activeCalendars, exceptions, date, date);
      const allBookings = await readAll(context, schema, 'prenotazioni', {
        filter: { stato: { _in: ['attiva', 'da_associare'] } },
      });
      const counts = bookedMap(allBookings);
      const slots = buildSlots(occurrences, counts, today, nowMinutes);
      const slot = slots.find((entry) => entry.time === time);

      if (!slot) {
        return sendError(res, 409, 'Lo slot non è in un giorno/orario di apertura.');
      }
      if (!slot.available) {
        const suggested = closestSuggestion(slots, time);
        const message =
          slot.date === today && timeToMinutes(time) - nowMinutes < BOOKING_CUTOFF_MINUTES
            ? 'Si può prenotare solo fino a 5 minuti prima dello slot.'
            : 'Lo slot è pieno.';
        return sendError(res, 409, message, suggested ? { suggested_slot: { time: suggested.time, end: suggested.end } } : {});
      }

      let createdVolunteer = false;
      let volunteer = await findVolunteerByEmail(context, schema, email);
      if (!volunteer) {
        const localPart = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
        const niceName = localPart
          ? localPart.replace(/\b\w/g, (letter) => letter.toUpperCase())
          : 'Nuovo volontario';
        const volunteers = makeService(context, schema, 'volontari');
        volunteer = await volunteers.readOne(
          await volunteers.createOne({
            nome: niceName,
            cognome: null,
            email,
            telefono: null,
            stato: 'da_verificare',
            user_id: null,
          }),
        );
        createdVolunteer = true;
      }

      const assigned = await volunteerContext(context, schema, volunteer);
      if (
        selectedAssistiti.length &&
        !createdVolunteer &&
        assigned.assignedIds.length &&
        !selectedAssistiti.every((item) => assigned.assignedIds.includes(item.id))
      ) {
        return sendError(res, 400, 'Uno degli assistiti non è associato a questo volontario.');
      }

      const selectedIds = selectedAssistiti.map((item) => item.id);
      const activeForFamilies = selectedIds.length
        ? allBookings.filter((booking) =>
            bookingFamilyIds(booking).some((id) => selectedIds.includes(id)),
          )
        : allBookings.filter(
            (booking) =>
              !booking.assistito &&
              booking.volontario === volunteer.id &&
              ['attiva', 'da_associare'].includes(booking.stato),
          );

      let bookingId = null;
      await context.database.transaction(async (trx) => {
        const bookings = makeService(context, schema, 'prenotazioni', trx);
        for (const previous of activeForFamilies) {
          await bookings.updateOne(previous.id, {
            stato: 'annullata',
            note: `${previous.note ? `${previous.note}\n` : ''}Annullata per riprenotazione.`,
          });
        }
        bookingId = await bookings.createOne({
          assistito: assistito?.id ?? null,
          famiglie: selectedIds,
          volontario: volunteer.id,
          data: date,
          ora_inizio: time,
          ora_fine: addMinutes(time, slot.slot),
          email_inserita: email,
          stato: assistito ? 'attiva' : 'da_associare',
          canale: 'link',
          note: null,
          sostituisce: activeForFamilies[0]?.id || null,
        });
      });

      const booking = await makeService(context, schema, 'prenotazioni').readOne(bookingId);
      const famiglieLabel = selectedAssistiti
        .map((item) => item.nome_referente)
        .filter(Boolean)
        .join(', ');

      // Se la nuova prenotazione sostituisce una o più prenotazioni attive,
      // invia prima la cancellazione con lo stesso UID dell'invito precedente.
      if (activeForFamilies.length) {
        const cancelAttachments = [];
        for (const previous of activeForFamilies) {
          const previousFamilies = await bookingFamilyNames(context, schema, previous);
          const attachment = buildBookingIcsAttachment({
            booking: previous,
            settings,
            families: previousFamilies,
            volunteer,
            method: 'CANCEL',
          });
          if (attachment) cancelAttachments.push(attachment);
        }
        const previous = activeForFamilies[0];
        const previousFamilies = await bookingFamilyNames(context, schema, previous);
        const cancelVars = bookingVariables({
          booking: previous,
          settings,
          families: previousFamilies,
          volunteer,
        });
        const cancelMessage = renderNotification(settings, 'prenotazione_annullata', cancelVars);
        await notifyEmail(context, schema, {
          to: email,
          subject: cancelMessage.subject,
          body: cancelMessage.body,
          attachments: cancelAttachments,
        });
      }

      const bookingVars = bookingVariables({
        booking,
        settings,
        families: famiglieLabel,
        volunteer,
      });
      const confirmation = renderNotification(settings, 'prenotazione_confermata', bookingVars);
      const confirmationAttachment = buildBookingIcsAttachment({
        booking,
        settings,
        families: famiglieLabel,
        volunteer,
        method: 'PUBLISH',
      });
      await notifyEmail(context, schema, {
        to: email,
        subject: confirmation.subject,
        body: confirmation.body,
        attachments: confirmationAttachment ? [confirmationAttachment] : [],
      });

      let adminNotified = false;
      if (createdVolunteer || !assistito) {
        const adminVars = {
          ...bookingVars,
          email,
          assistiti: selectedAssistiti.length
            ? selectedAssistiti.map((item) => `${item.nome_referente} (${item.codice})`).join(', ')
            : 'da associare',
        };
        const adminMessage = renderNotification(settings, 'nuovo_volontario_admin', adminVars);
        adminNotified = await notifyEmail(context, schema, {
          to: settings.adminEmail,
          subject: adminMessage.subject,
          body: adminMessage.body,
        });
      }

      const replaced = activeForFamilies.length > 0;
      res.status(replaced ? 200 : 201).json({
        message: replaced
          ? 'Prenotazione attiva. La prenotazione precedente è stata cancellata.'
          : assistito
            ? 'Prenotazione attiva.'
            : 'Prenotazione attiva. La famiglia sarà associata al ritiro.',
        booking: {
          id: booking.id,
          date: booking.data,
          time: normalizeTime(booking.ora_inizio),
          assistito: assistito
            ? { codice: assistito.codice, nome_referente: assistito.nome_referente }
            : null,
          famiglie: selectedAssistiti.map((item) => ({
            id: item.id,
            codice: item.codice,
            nome_referente: item.nome_referente,
          })),
          stato: booking.stato,
        },
        created_volunteer: createdVolunteer,
        admin_notified: adminNotified,
      });
    }),
  );

  // ----------------------------------- POST /public/bookings/cancel
  router.post(
    '/public/bookings/cancel',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const email = normalizeEmail(req.body?.email);
      const bookingId = String(req.body?.booking_id ?? '').trim();

      if (!EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');
      if (!isUuid(bookingId)) return sendError(res, 400, 'booking_id non valido.');

      const volunteer = await findVolunteerByEmail(context, schema, email);
      if (!volunteer) return sendError(res, 404, 'Volontario non trovato.');

      const bookingsService = makeService(context, schema, 'prenotazioni');
      let booking;
      try {
        booking = await bookingsService.readOne(bookingId);
      } catch {
        return sendError(res, 404, 'Prenotazione non trovata.');
      }

      const assigned = await volunteerContext(context, schema, volunteer);
      const ownsBooking =
        booking.volontario === volunteer.id || assigned.assignedIds.includes(booking.assistito);
      if (!ownsBooking) return sendError(res, 403, 'Prenotazione non associata a questa email.');

      if (booking.stato === 'annullata') {
        return res.json({ message: 'Prenotazione già annullata.', booking: { id: booking.id, stato: booking.stato } });
      }
      if (!['attiva', 'da_associare'].includes(booking.stato)) {
        return sendError(res, 409, 'La prenotazione non è più annullabile.');
      }

      await bookingsService.updateOne(booking.id, {
        stato: 'annullata',
        note: `${booking.note ? `${booking.note}\n` : ''}Annullata dal link pubblico.`,
      });

      const settings = await readSettings(context, schema);
      const families = await bookingFamilyNames(context, schema, booking);
      const cancelVars = bookingVariables({ booking, settings, families, volunteer });
      const cancelMessage = renderNotification(settings, 'prenotazione_annullata', cancelVars);
      const cancelAttachment = buildBookingIcsAttachment({
        booking,
        settings,
        families,
        volunteer,
        method: 'CANCEL',
      });
      await notifyEmail(context, schema, {
        to: email,
        subject: cancelMessage.subject,
        body: cancelMessage.body,
        attachments: cancelAttachment ? [cancelAttachment] : [],
      });

      res.json({
        message: 'Prenotazione annullata.',
        booking: { id: booking.id, date: booking.data, time: normalizeTime(booking.ora_inizio), stato: 'annullata' },
      });
    }),
  );

  // ------------------------------------------ GET /public/events
  router.get(
    '/public/events',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const email = normalizeEmail(req.query.email);
      if (email && !EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');

      const [events, signups] = await Promise.all([
        readAll(context, schema, 'eventi_calendario'),
        readAll(context, schema, 'iscrizioni_eventi'),
      ]);
      const today = todayRome();
      const maxDate = addDays(today, 60);
      const byEvent = new Map();
      for (const signup of signups) {
        if (!byEvent.has(signup.evento)) byEvent.set(signup.evento, []);
        byEvent.get(signup.evento).push(signup);
      }

      res.json({
        events: events
          .filter((event) => event.attivo !== false && event.data >= today && event.data <= maxDate)
          .sort((a, b) =>
            `${a.data} ${normalizeTime(a.ora_inizio)}`.localeCompare(`${b.data} ${normalizeTime(b.ora_inizio)}`),
          )
          .map((event) => {
            const eventSignups = byEvent.get(event.id) || [];
            return {
              id: event.id,
              titolo: event.titolo,
              tipo: event.tipo || 'altro',
              data: event.data,
              ora_inizio: normalizeTime(event.ora_inizio),
              ora_fine: event.ora_fine ? normalizeTime(event.ora_fine) : null,
              colore: event.colore || '',
              luogo: event.luogo || null,
              descrizione: event.descrizione || null,
              iscritti: eventSignups.length,
              iscritto: Boolean(email && eventSignups.some((signup) => normalizeEmail(signup.email) === email)),
            };
          }),
      });
    }),
  );

  // -------------------------------- POST /public/events/:id/signup
  router.post(
    '/public/events/:id/signup',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const eventId = String(req.params?.id || '').trim();
      const email = normalizeEmail(req.body?.email);
      const nomeInput = String(req.body?.nome || '').trim();
      if (!isUuid(eventId)) return sendError(res, 400, 'event_id non valido.');
      if (!EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');

      const events = makeService(context, schema, 'eventi_calendario');
      let event;
      try {
        event = await events.readOne(eventId);
      } catch {
        return sendError(res, 404, 'Evento non trovato.');
      }
      if (event.attivo === false) return sendError(res, 409, 'Evento non attivo.');
      if (event.data < todayRome()) return sendError(res, 409, 'L’evento è già passato.');

      const signups = makeService(context, schema, 'iscrizioni_eventi');
      const existing = await signups.readByQuery({
        filter: { evento: { _eq: eventId }, email: { _eq: email } },
        limit: 1,
        fields: ['*'],
      });
      if (existing.length) {
        return res.json({
          message: 'Sei già iscritto a questo evento.',
          event: { id: event.id, titolo: event.titolo },
          iscrizione: existing[0],
        });
      }

      const volunteer = await findVolunteerByEmail(context, schema, email);
      const localPart = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
      const nome = nomeInput || (volunteer ? volunteerFullName(volunteer) : null) || (localPart ? localPart.replace(/\b\w/g, (letter) => letter.toUpperCase()) : null);
      const iscrizione = await signups.readOne(
        await signups.createOne({
          evento: eventId,
          email,
          nome,
          note: null,
        }),
      );

      const settings = await readSettings(context, schema);
      const eventVars = eventVariables({ event, settings, attendeeName: nome || '' });
      const confirmation = renderNotification(settings, 'iscrizione_evento_confermata', eventVars);
      const attachment = buildEventIcsAttachment({
        event,
        settings,
        attendeeEmail: email,
        attendeeName: nome || '',
        method: 'PUBLISH',
      });
      await notifyEmail(context, schema, {
        to: email,
        subject: confirmation.subject,
        body: confirmation.body,
        attachments: attachment ? [attachment] : [],
      });

      res.status(201).json({
        message: 'Iscrizione registrata.',
        event: { id: event.id, titolo: event.titolo },
        iscrizione,
      });
    }),
  );

  // -------------------------------- POST /public/events/:id/cancel
  router.post(
    '/public/events/:id/cancel',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const eventId = String(req.params?.id || '').trim();
      const email = normalizeEmail(req.body?.email);
      if (!isUuid(eventId)) return sendError(res, 400, 'event_id non valido.');
      if (!EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');

      const signups = makeService(context, schema, 'iscrizioni_eventi');
      const existing = await signups.readByQuery({
        filter: { evento: { _eq: eventId }, email: { _eq: email } },
        limit: 1,
        fields: ['id', 'nome'],
      });
      if (!existing.length) return sendError(res, 404, 'Iscrizione non trovata.');
      await signups.deleteOne(existing[0].id);

      let event = null;
      try {
        event = await makeService(context, schema, 'eventi_calendario').readOne(eventId);
      } catch {
        event = null;
      }
      if (event) {
        const settings = await readSettings(context, schema);
        const attendeeName = existing[0].nome || '';
        const eventVars = eventVariables({ event, settings, attendeeName });
        const cancellation = renderNotification(settings, 'iscrizione_evento_annullata', eventVars);
        const attachment = buildEventIcsAttachment({
          event,
          settings,
          attendeeEmail: email,
          attendeeName,
          method: 'CANCEL',
        });
        await notifyEmail(context, schema, {
          to: email,
          subject: cancellation.subject,
          body: cancellation.body,
          attachments: attachment ? [attachment] : [],
        });
      }

      res.json({ message: 'Iscrizione annullata.' });
    }),
  );

}
