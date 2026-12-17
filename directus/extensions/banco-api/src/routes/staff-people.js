import {
  EMAIL,
  isEmailConfigured,
  isUuid,
  makeService,
  normalizeEmail,
  notifyEmail,
  readAll,
  readSettings,
  requireLevel,
  resolveUserLevel,
  sendError,
  volunteerFullName,
} from '../shared.js';
import { buildSampleIcsAttachment } from '../notifications.js';

const STATI_VOLONTARIO = ['attivo', 'da_verificare', 'sospeso'];
const LIVELLI = ['volontario', 'manager', 'admin'];
const ROLE_NAME_BY_LEVEL = { volontario: 'Volontario', manager: 'Manager', admin: 'Admin' };

function validatePassword(password) {
  if (String(password).length < 8) return 'La password deve avere almeno 8 caratteri.';
  if (!/[A-Z]/.test(String(password))) return 'La password deve contenere almeno una maiuscola.';
  return '';
}


function levelOf(value) {
  const level = String(value ?? '').trim();
  return LIVELLI.includes(level) ? level : null;
}

function roleNameForLevel(level) {
  return ROLE_NAME_BY_LEVEL[level] || null;
}

async function roleForLevel(context, schema, level) {
  const name = roleNameForLevel(level);
  if (!name) return null;
  const roles = await readAll(context, schema, 'directus_roles', {
    filter: { name: { _eq: name } },
    fields: ['id', 'name'],
    limit: 1,
  });
  return roles[0] || null;
}

async function roleNameMap(context, schema) {
  const roles = await makeService(context, schema, 'directus_roles').readByQuery({
    fields: ['id', 'name'],
    limit: -1,
  });
  return new Map(roles.map((role) => [role.id, role.name]));
}

function volunteerUser(user) {
  return user ? { id: user.id, email: user.email || null } : null;
}

function serializeVolunteer(volunteer, usersById, full) {
  const base = {
    id: volunteer.id,
    nome: volunteer.nome ?? null,
    cognome: volunteer.cognome ?? null,
    nome_completo: volunteerFullName(volunteer),
    email: volunteer.email ?? null,
    stato: volunteer.stato,
  };
  if (!full) return base;
  return {
    ...base,
    telefono: volunteer.telefono ?? null,
    note: volunteer.note ?? null,
    user_id: volunteer.user_id ?? null,
    user: volunteerUser(volunteer.user_id ? usersById.get(volunteer.user_id) : null),
  };
}

function serializeAssignment(assignment, volontariById, assistitiById) {
  const volontario = volontariById.get(assignment.volontario) || null;
  const assistito = assistitiById.get(assignment.assistito) || null;
  return {
    id: assignment.id,
    volontario: volontario
      ? {
          id: volontario.id,
          nome: volontario.nome ?? null,
          cognome: volontario.cognome ?? null,
          nome_completo: volunteerFullName(volontario),
          email: volontario.email ?? null,
        }
      : null,
    assistito: assistito
      ? { id: assistito.id, codice: assistito.codice, nome_referente: assistito.nome_referente }
      : null,
  };
}

async function countActiveDirectusAdmins(context) {
  const result = await context.database('directus_users as users')
    .join('directus_roles as roles', 'roles.id', 'users.role')
    .where('users.status', 'active')
    .where('roles.name', 'Administrator')
    .count({ count: '*' });
  return Number(result?.[0]?.count || 0);
}

async function countActiveAdmins(context, schema) {
  const users = await makeService(context, schema, 'directus_users').readByQuery({
    filter: { status: { _eq: 'active' } },
    fields: ['id'],
    limit: -1,
  });
  let count = 0;
  for (const user of users) {
    if ((await resolveUserLevel(context, schema, user.id)) === 'admin') count += 1;
  }
  return count;
}

export default function registerStaffPeopleRoutes(router, context, route) {
  // ------------------------------------------------ GET /staff/me
  router.get(
    '/staff/me',
    route(async (req, res) => {
      const access = requireLevel(req, res, 'volontario');
      if (!access) return;
      const schema = await context.getSchema();
      const users = makeService(context, schema, 'directus_users');
      let user;
      try {
        user = await users.readOne(access.user, {
          fields: ['id', 'email', 'first_name', 'last_name', 'role', 'status', 'must_change_password'],
        });
      } catch {
        return sendError(res, 404, 'Utente non trovato.');
      }
      let roleName = null;
      if (user.role) {
        try {
          const role = await makeService(context, schema, 'directus_roles').readOne(user.role, {
            fields: ['id', 'name'],
          });
          roleName = role?.name || null;
        } catch {
          roleName = null;
        }
      }
      res.json({
        user: {
          id: user.id,
          email: user.email || null,
          first_name: user.first_name || null,
          last_name: user.last_name || null,
          role: user.role || null,
          role_name: roleName,
          status: user.status || null,
          must_change_password: Boolean(user.must_change_password),
        },
        level: access.level,
      });
    }),
  );

  // ---------------------------------- POST /staff/me/password
  router.post(
    '/staff/me/password',
    route(async (req, res) => {
      const access = requireLevel(req, res, 'volontario');
      if (!access) return;
      const schema = await context.getSchema();
      const currentPassword = String(req.body?.current_password || '');
      const newPassword = String(req.body?.new_password || '');
      if (!currentPassword || !newPassword) {
        return sendError(res, 400, 'Password attuale e nuova password sono obbligatorie.');
      }
      const passwordError = validatePassword(newPassword);
      if (passwordError) return sendError(res, 400, passwordError);
      if (currentPassword === newPassword) {
        return sendError(res, 400, 'La nuova password deve essere diversa da quella attuale.');
      }

      try {
        const authentication = new context.services.AuthenticationService({
          schema,
          accountability: { admin: true },
        });
        await authentication.verifyPassword(access.user, currentPassword);
      } catch {
        return sendError(res, 400, 'Password attuale non corretta.');
      }

      await new context.services.UsersService({
        schema,
        accountability: { admin: true },
      }).updateOne(access.user, {
        password: newPassword,
        must_change_password: false,
      });

      res.json({ message: 'Password aggiornata.' });
    }),
  );

  // ------------------------------------- POST /staff/email/test
  router.post(
    '/staff/email/test',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const to = normalizeEmail(req.body?.to);
      if (!EMAIL.test(to)) return sendError(res, 400, 'Email non valida.');

      const includeIcal = Boolean(req.body?.include_ical);
      const configured = isEmailConfigured();
      const attachments = [];
      if (includeIcal) {
        const settings = await readSettings(context, schema);
        const attachment = buildSampleIcsAttachment(settings, to);
        if (attachment) attachments.push(attachment);
      }
      const sent = await notifyEmail(context, schema, {
        to,
        subject: 'Test email — Banco di Solidarietà',
        body: [
          'Questa è un’email di test inviata dal portale del Banco di Solidarietà.',
          '',
          'Se la ricevi, la configurazione SMTP è corretta.',
        ].join('\n'),
        attachments,
      });

      res.json({
        configured,
        sent,
        simulated: !configured,
        ical_attached: attachments.length > 0,
        message: !configured
          ? 'SMTP non configurato: email registrata come simulata.'
          : sent
            ? includeIcal
              ? 'Email di test con invito calendario inviata.'
              : 'Email di test inviata.'
            : 'Invio fallito: controlla i log e la configurazione SMTP.',
      });
    }),
  );

  // --------------------------------------- GET /staff/volunteers
  router.get(
    '/staff/volunteers',
    route(async (req, res) => {
      const access = requireLevel(req, res, 'manager');
      if (!access) return;
      const schema = await context.getSchema();
      const search = normalizeEmail(req.query.search);
      const volunteers = await readAll(context, schema, 'volontari', { sort: ['nome'] });
      const filtered = search
        ? volunteers.filter(
            (volunteer) =>
              normalizeEmail(volunteer.nome).includes(search.replace(/\s+/g, ' ')) ||
              normalizeEmail(volunteer.cognome).includes(search.replace(/\s+/g, ' ')) ||
              normalizeEmail(volunteer.email).includes(search),
          )
        : volunteers;

      // Manager e admin possono correggere l'anagrafica dei volontari.
      const full = true;
      const usersById = new Map();
      if (full) {
        const ids = [...new Set(filtered.map((volunteer) => volunteer.user_id).filter(Boolean))];
        if (ids.length) {
          const users = await makeService(context, schema, 'directus_users').readByQuery({
            filter: { id: { _in: ids } },
            fields: ['id', 'email'],
            limit: -1,
          });
          for (const user of users) usersById.set(user.id, user);
        }
      }

      res.json({
        volunteers: filtered.map((volunteer) => serializeVolunteer(volunteer, usersById, full)),
      });
    }),
  );

  // -------------------------------------- POST /staff/volunteers
  router.post(
    '/staff/volunteers',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const body = req.body || {};
      const nome = String(body.nome || '').trim();
      if (!nome) return sendError(res, 400, 'Il nome è obbligatorio.');
      const cognome = body.cognome == null ? null : String(body.cognome).trim() || null;

      const email = body.email === undefined || body.email === null || body.email === ''
        ? null
        : normalizeEmail(body.email);
      if (email && !EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');

      const stato = body.stato === undefined ? 'attivo' : String(body.stato).trim();
      if (!STATI_VOLONTARIO.includes(stato)) {
        return sendError(res, 400, 'Stato non valido (attivo, da_verificare, sospeso).');
      }

      const service = makeService(context, schema, 'volontari');
      const createdId = await service.createOne({
        nome,
        cognome,
        email,
        telefono: body.telefono == null ? null : String(body.telefono).trim() || null,
        stato,
        note: body.note == null ? null : String(body.note).trim() || null,
        user_id: null,
      });
      const volunteer = await service.readOne(createdId);
      res.status(201).json({
        volunteer: serializeVolunteer(volunteer, new Map(), true),
      });
    }),
  );

  // ------------------------------------- PATCH /staff/volunteers/:id
  router.patch(
    '/staff/volunteers/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'volontario_id non valido.');

      const service = makeService(context, schema, 'volontari');
      try {
        await service.readOne(id);
      } catch {
        return sendError(res, 404, 'Volontario non trovato.');
      }

      const body = req.body || {};
      const payload = {};
      if (body.nome !== undefined) {
        const nome = String(body.nome || '').trim();
        if (!nome) return sendError(res, 400, 'Il nome è obbligatorio.');
        payload.nome = nome;
      }
      if (body.cognome !== undefined) {
        payload.cognome = body.cognome == null ? null : String(body.cognome).trim() || null;
      }
      if (body.email !== undefined) {
        if (body.email === null || body.email === '') {
          payload.email = null;
        } else {
          const email = normalizeEmail(body.email);
          if (!EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');
          payload.email = email;
        }
      }
      if (body.telefono !== undefined) {
        payload.telefono = body.telefono == null ? null : String(body.telefono).trim() || null;
      }
      if (body.stato !== undefined) {
        const stato = String(body.stato).trim();
        if (!STATI_VOLONTARIO.includes(stato)) {
          return sendError(res, 400, 'Stato non valido (attivo, da_verificare, sospeso).');
        }
        payload.stato = stato;
      }
      if (body.note !== undefined) {
        payload.note = body.note == null ? null : String(body.note).trim() || null;
      }
      if (!Object.keys(payload).length) return sendError(res, 400, 'Nessun campo da aggiornare.');

      await service.updateOne(id, payload);
      const volunteer = await service.readOne(id);

      let user = null;
      if (volunteer.user_id) {
        try {
          user = await makeService(context, schema, 'directus_users').readOne(volunteer.user_id, {
            fields: ['id', 'email'],
          });
        } catch {
          user = null;
        }
      }
      res.json({ volunteer: serializeVolunteer(volunteer, new Map(user ? [[user.id, user]] : []), true) });
    }),
  );

  // ------------------------- POST /staff/volunteers/:id/unlink-account
  router.post(
    '/staff/volunteers/:id/unlink-account',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'volontario_id non valido.');

      const volunteers = makeService(context, schema, 'volontari');
      let volunteer;
      try {
        volunteer = await volunteers.readOne(id);
      } catch {
        return sendError(res, 404, 'Volontario non trovato.');
      }
      if (!volunteer.user_id) {
        return sendError(res, 409, 'Nessun account collegato a questo volontario.');
      }

      let user = null;
      try {
        user = await makeService(context, schema, 'directus_users').readOne(volunteer.user_id, {
          fields: ['id', 'email', 'role', 'status'],
        });
      } catch {
        user = null;
      }

      if (user) {
        let roleName = null;
        if (user.role) {
          try {
            const role = await makeService(context, schema, 'directus_roles').readOne(user.role, {
              fields: ['id', 'name'],
            });
            roleName = role?.name || null;
          } catch {
            roleName = null;
          }
        }
        if (roleName === 'Administrator') {
          return sendError(res, 409, 'Non è possibile scollegare un amministratore Directus.');
        }
        const level = await resolveUserLevel(context, schema, user.id);
        if (level === 'admin') {
          return sendError(res, 409, 'Non è possibile scollegare un account amministratore.');
        }

        await new context.services.UsersService({
          schema,
          accountability: { admin: true },
        }).deleteOne(user.id);
      }

      // L'account è eliminato ma il volontario resta in anagrafica.
      await volunteers.updateOne(id, { user_id: null });
      const updated = await volunteers.readOne(id);
      res.json({
        message: 'Account scollegato. Il volontario resta in anagrafica.',
        volunteer: serializeVolunteer(updated, new Map(), true),
      });
    }),
  );

  // ------------------------------------- DELETE /staff/volunteers/:id
  router.delete(
    '/staff/volunteers/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'volontario_id non valido.');

      const volunteers = makeService(context, schema, 'volontari');
      let volunteer;
      try {
        volunteer = await volunteers.readOne(id);
      } catch {
        return sendError(res, 404, 'Volontario non trovato.');
      }
      if (volunteer.user_id) {
        return sendError(
          res,
          409,
          'Scollega prima l’account collegato, poi elimina il volontario.',
        );
      }

      await volunteers.deleteOne(id);
      res.json({ message: 'Volontario eliminato.' });
    }),
  );

  // -------------------------------------- GET /staff/assignments
  router.get(
    '/staff/assignments',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const search = normalizeEmail(req.query.search);
      const volontarioId = String(req.query?.volontario_id || '').trim();
      const assistitoId = String(req.query?.assistito_id || '').trim();
      if (volontarioId && !isUuid(volontarioId)) {
        return sendError(res, 400, 'volontario_id non valido.');
      }
      if (assistitoId && !isUuid(assistitoId)) {
        return sendError(res, 400, 'assistito_id non valido.');
      }
      const [assignments, volontari, assistiti] = await Promise.all([
        readAll(context, schema, 'assegnazioni'),
        readAll(context, schema, 'volontari'),
        readAll(context, schema, 'assistiti'),
      ]);
      const volontariById = new Map(volontari.map((volunteer) => [volunteer.id, volunteer]));
      const assistitiById = new Map(assistiti.map((assistito) => [assistito.id, assistito]));

      const rows = assignments
        .map((assignment) => serializeAssignment(assignment, volontariById, assistitiById))
        .filter((assignment) => assignment.volontario && assignment.assistito)
        .filter((assignment) => {
          if (volontarioId && assignment.volontario.id !== volontarioId) return false;
          if (assistitoId && assignment.assistito.id !== assistitoId) return false;
          if (!search) return true;
          return [
            assignment.volontario.nome,
            assignment.volontario.email,
            assignment.assistito.codice,
            assignment.assistito.nome_referente,
          ].some((value) => normalizeEmail(value).includes(search));
        })
        .sort((a, b) => {
          const left = `${a.volontario.nome}|${a.assistito.codice}`;
          const right = `${b.volontario.nome}|${b.assistito.codice}`;
          return left.localeCompare(right);
        });

      res.json({ assignments: rows });
    }),
  );

  // ------------------------------------- POST /staff/assignments
  router.post(
    '/staff/assignments',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const volontarioId = String(req.body?.volontario_id || '').trim();
      const assistitoId = String(req.body?.assistito_id || '').trim();
      if (!isUuid(volontarioId)) return sendError(res, 400, 'volontario_id non valido.');
      if (!isUuid(assistitoId)) return sendError(res, 400, 'assistito_id non valido.');

      const [volontari, assistiti] = await Promise.all([
        makeService(context, schema, 'volontari').readByQuery({
          filter: { id: { _eq: volontarioId } },
          fields: ['id', 'nome', 'email'],
          limit: 1,
        }),
        makeService(context, schema, 'assistiti').readByQuery({
          filter: { id: { _eq: assistitoId } },
          fields: ['id', 'codice', 'nome_referente'],
          limit: 1,
        }),
      ]);
      const volontario = volontari[0] || null;
      const assistito = assistiti[0] || null;
      if (!volontario) return sendError(res, 404, 'Volontario non trovato.');
      if (!assistito) return sendError(res, 404, 'Assistito non trovato.');

      const service = makeService(context, schema, 'assegnazioni');
      const existing = await service.readByQuery({
        filter: {
          volontario: { _eq: volontarioId },
          assistito: { _eq: assistitoId },
        },
        fields: ['id'],
        limit: 1,
      });
      if (existing.length) {
        return sendError(res, 409, 'Assegnazione già esistente.');
      }

      const createdId = await service.createOne({
        volontario: volontarioId,
        assistito: assistitoId,
        ruolo: null,
      });
      res.status(201).json({
        assignment: {
          id: createdId,
          volontario: { id: volontario.id, nome: volontario.nome, email: volontario.email ?? null },
          assistito: {
            id: assistito.id,
            codice: assistito.codice,
            nome_referente: assistito.nome_referente,
          },
        },
      });
    }),
  );

  // ----------------------------------- DELETE /staff/assignments/:id
  router.delete(
    '/staff/assignments/:id',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'assignment_id non valido.');

      const service = makeService(context, schema, 'assegnazioni');
      try {
        await service.readOne(id);
      } catch {
        return sendError(res, 404, 'Assegnazione non trovata.');
      }
      await service.deleteOne(id);
      res.json({ message: 'Assegnazione eliminata.' });
    }),
  );

  // ------------------------------------------ GET /staff/users
  router.get(
    '/staff/users',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const search = normalizeEmail(req.query.search);
      const [users, roles, volontari] = await Promise.all([
        makeService(context, schema, 'directus_users').readByQuery({
          fields: ['id', 'email', 'first_name', 'last_name', 'role', 'status', 'must_change_password'],
          limit: -1,
          sort: ['email'],
        }),
        roleNameMap(context, schema),
        readAll(context, schema, 'volontari'),
      ]);
      const volontariByUser = new Map(
        volontari.filter((volunteer) => volunteer.user_id).map((volunteer) => [volunteer.user_id, volunteer]),
      );

      const directusAdmins = await countActiveDirectusAdmins(context);
      const rows = [];
      for (const user of users) {
        if (
          search &&
          ![user.email, user.first_name, user.last_name].some((value) =>
            normalizeEmail(value).includes(search),
          )
        ) {
          continue;
        }
        const volunteer = volontariByUser.get(user.id) || null;
        const roleName = user.role ? roles.get(user.role) || null : null;
        rows.push({
          id: user.id,
          email: user.email || null,
          first_name: user.first_name || null,
          last_name: user.last_name || null,
          level: await resolveUserLevel(context, schema, user.id),
          role_name: roleName,
          status: user.status || null,
          must_change_password: Boolean(user.must_change_password),
          directus_admin: roleName === 'Administrator',
          last_directus_admin: roleName === 'Administrator' && directusAdmins <= 1,
          volontario: volunteer
          ? {
              id: volunteer.id,
              nome: volunteer.nome ?? null,
              cognome: volunteer.cognome ?? null,
              nome_completo: volunteerFullName(volunteer),
            }
          : null,
        });
      }

      res.json({ users: rows });
    }),
  );

  // ----------------------------------------- POST /staff/users
  router.post(
    '/staff/users',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const body = req.body || {};

      const email = normalizeEmail(body.email);
      if (!EMAIL.test(email)) return sendError(res, 400, 'Email obbligatoria e valida.');

      const password = String(body.password ?? '');
      if (password.length < 8) {
        return sendError(res, 400, 'La password deve avere almeno 8 caratteri.');
      }

      const level = body.level === undefined ? 'volontario' : levelOf(body.level);
      if (!level) return sendError(res, 400, 'Livello non valido (volontario, manager, admin).');

      const volontarioId = body.volontario_id ? String(body.volontario_id).trim() : null;
      let volunteer = null;
      if (volontarioId) {
        if (!isUuid(volontarioId)) return sendError(res, 400, 'volontario_id non valido.');
        try {
          volunteer = await makeService(context, schema, 'volontari').readOne(volontarioId, {
            fields: ['id', 'nome', 'cognome', 'email', 'user_id'],
          });
        } catch {
          return sendError(res, 404, 'Volontario non trovato.');
        }
        if (volunteer.user_id) {
          return sendError(res, 409, 'Il volontario è già collegato a un utente.');
        }
      }

      const role = await roleForLevel(context, schema, level);
      if (!role) {
        return sendError(
          res,
          409,
          `Ruolo «${roleNameForLevel(level)}» non configurato. Esegui scripts/bootstrap-roles.mjs.`,
        );
      }

      let firstName = body.first_name == null ? null : String(body.first_name).trim() || null;
      let lastName = body.last_name == null ? null : String(body.last_name).trim() || null;
      if (!firstName && !lastName && volunteer) {
        firstName = volunteer.nome || null;
        lastName = volunteer.cognome || null;
        if (!lastName && volunteer.nome && String(volunteer.nome).includes(' ')) {
          const parts = String(volunteer.nome).trim().split(/\s+/).filter(Boolean);
          firstName = parts[0] || null;
          lastName = parts.slice(1).join(' ') || null;
        }
      }

      let createdId;
      try {
        createdId = await new context.services.UsersService({
          schema,
          accountability: { admin: true },
        }).createOne({
          email,
          password,
          first_name: firstName,
          last_name: lastName,
          role: role.id,
          status: 'active',
          must_change_password: level !== 'admin',
        });
      } catch (error) {
        const message = String(error?.message || '');
        if (/unique|exist|duplicate/i.test(message) || error?.code === 'RECORD_NOT_UNIQUE') {
          return sendError(res, 409, 'Esiste già un utente con questa email.');
        }
        throw error;
      }

      if (volunteer) {
        const link = { user_id: createdId };
        // Se il volontario non aveva email, quella dell'account diventa
        // l'email di contatto per il riconoscimento nelle prenotazioni.
        if (!volunteer.email) link.email = email;
        await makeService(context, schema, 'volontari').updateOne(volunteer.id, link);
        if (!volunteer.email) volunteer.email = email;
      }

      const user = await makeService(context, schema, 'directus_users').readOne(createdId, {
        fields: ['id', 'email', 'first_name', 'last_name', 'role', 'status'],
      });

      res.status(201).json({
        user: {
          id: user.id,
          email: user.email || null,
          first_name: user.first_name || null,
          last_name: user.last_name || null,
          role: user.role || null,
          role_name: role.name,
          status: user.status || null,
          level,
          volontario: volunteer
          ? {
              id: volunteer.id,
              nome: volunteer.nome ?? null,
              cognome: volunteer.cognome ?? null,
              nome_completo: volunteerFullName(volunteer),
            }
          : null,
        },
      });
    }),
  );

  // --------------------- POST /staff/users/:id/temp-password
  router.post(
    '/staff/users/:id/temp-password',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'user_id non valido.');
      const password = String(req.body?.password || '');
      const passwordError = validatePassword(password);
      if (passwordError) return sendError(res, 400, passwordError);

      const users = makeService(context, schema, 'directus_users');
      let user;
      try {
        user = await users.readOne(id, { fields: ['id', 'email', 'role'] });
      } catch {
        return sendError(res, 404, 'Utente non trovato.');
      }
      let roleName = null;
      if (user.role) {
        try {
          const role = await makeService(context, schema, 'directus_roles').readOne(user.role, {
            fields: ['id', 'name'],
          });
          roleName = role?.name || null;
        } catch {
          roleName = null;
        }
      }
      if (roleName === 'Administrator') {
        return sendError(
          res,
          409,
          'Gli amministratori Directus non usano il cambio password forzato.',
        );
      }
      const level = await resolveUserLevel(context, schema, id);
      if (level === 'admin') {
        return sendError(
          res,
          409,
          'Gli amministratori non usano il cambio password forzato.',
        );
      }
      await new context.services.UsersService({
        schema,
        accountability: { admin: true },
      }).updateOne(id, {
        password,
        must_change_password: true,
      });
      res.json({ message: 'Password temporanea reimpostata.' });
    }),
  );

  // ------------------------------- PATCH /staff/users/:id/level
  router.patch(
    '/staff/users/:id/level',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'user_id non valido.');
      const level = levelOf(req.body?.level);
      if (!level) return sendError(res, 400, 'Livello non valido (volontario, manager, admin).');

      const users = makeService(context, schema, 'directus_users');
      let user;
      try {
        user = await users.readOne(id, { fields: ['id', 'email', 'status', 'role'] });
      } catch {
        return sendError(res, 404, 'Utente non trovato.');
      }

      let roleName = null;
      if (user.role) {
        try {
          const role = await makeService(context, schema, 'directus_roles').readOne(user.role, {
            fields: ['id', 'name'],
          });
          roleName = role?.name || null;
        } catch {
          roleName = null;
        }
      }
      if (roleName === 'Administrator' && level !== 'admin') {
        const directusAdmins = await countActiveDirectusAdmins(context);
        if (directusAdmins <= 1) {
          return sendError(
            res,
            409,
            "Non è possibile rimuovere l'ultimo amministratore Directus attivo.",
          );
        }
      }

      const currentLevel = await resolveUserLevel(context, schema, id);
      if (currentLevel === level) {
        return res.json({
          message: 'Livello invariato.',
          user: { id: user.id, email: user.email || null, level },
        });
      }

      // Non togliere il ruolo all'ultimo admin attivo (include l'auto-degrado).
      if (currentLevel === 'admin' && level !== 'admin') {
        const admins = await countActiveAdmins(context, schema);
        if (admins <= 1) {
          return sendError(res, 409, "Non è possibile rimuovere l'ultimo amministratore attivo.");
        }
      }

      const role = await roleForLevel(context, schema, level);
      if (!role) {
        return sendError(
          res,
          409,
          `Ruolo «${roleNameForLevel(level)}» non configurato. Esegui scripts/bootstrap-roles.mjs.`,
        );
      }

      await new context.services.UsersService({
        schema,
        accountability: { admin: true },
      }).updateOne(id, { role: role.id });

      res.json({
        message: 'Livello aggiornato.',
        user: {
          id: user.id,
          email: user.email || null,
          role: role.id,
          role_name: role.name,
          level,
        },
      });
    }),
  );
}
