import {
  EMAIL,
  makeService,
  readAll,
  requireLevel,
  sendError,
} from '../shared.js';
import {
  EMAIL_BODY_MAX,
  EMAIL_SUBJECT_MAX,
  EMAIL_TEMPLATES,
  SETTINGS_FIELDS,
  readSettingsValues,
  templateStorageKeys,
  validateTemplatePlaceholders,
} from '../mail-templates.js';

const SLUG = /^[a-z0-9][a-z0-9-]*$/;

function schemaResponse() {
  return {
    fields: SETTINGS_FIELDS,
    templates: EMAIL_TEMPLATES.map((template) => ({
      key: template.key,
      label: template.label,
      recipient: template.recipient,
      placeholders: template.placeholders,
      subjectOnly: Boolean(template.subjectOnly),
      defaultSubject: template.defaultSubject,
      defaultBody: template.defaultBody,
    })),
  };
}

async function settingsResponse(context, schema) {
  const rows = await readAll(context, schema, 'impostazioni');
  const map = Object.fromEntries(rows.map((row) => [row.chiave, row.valore]));
  const { values, templates } = readSettingsValues(map);
  return {
    settings: values,
    templates,
    schema: schemaResponse(),
  };
}

function validateSetting(field, raw) {
  const text = String(raw ?? '').trim();
  if (field.type === 'email') {
    if (!EMAIL.test(text)) return { error: `${field.label}: inserisci un indirizzo email valido.` };
    return { value: text };
  }
  if (field.type === 'number') {
    const number = Number.parseInt(text, 10);
    if (!Number.isFinite(number) || String(number) !== text.replace(/^0+(?=\d)/, '')) {
      return { error: `${field.label}: inserisci un numero intero valido.` };
    }
    if (number < field.min || number > field.max) {
      return { error: `${field.label}: valore tra ${field.min} e ${field.max}.` };
    }
    return { value: String(number) };
  }
  if (!text) return { error: `${field.label}: il campo è obbligatorio.` };
  if (field.max && text.length > field.max) {
    return { error: `${field.label}: massimo ${field.max} caratteri.` };
  }
  if (field.key === 'link_pubblico_slug' && !SLUG.test(text)) {
    return { error: `${field.label}: usa solo lettere minuscole, numeri e trattini.` };
  }
  if (Array.isArray(field.placeholders)) {
    const placeholderError = validateTemplatePlaceholders(text, field.placeholders, field.label);
    if (placeholderError) return { error: placeholderError };
  }
  return { value: text };
}

function validatePayload(body) {
  const errors = [];
  const values = {};
  const payload = body && typeof body === 'object' ? body : {};

  const settingsInput =
    payload.settings && typeof payload.settings === 'object' ? payload.settings : null;
  if (settingsInput) {
    for (const field of SETTINGS_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(settingsInput, field.key)) continue;
      const result = validateSetting(field, settingsInput[field.key]);
      if (result.error) errors.push(result.error);
      else values[field.key] = result.value;
    }
  }

  const templatesInput =
    payload.templates && typeof payload.templates === 'object' ? payload.templates : null;
  if (templatesInput) {
    for (const template of EMAIL_TEMPLATES) {
      const entry = templatesInput[template.key];
      if (!entry || typeof entry !== 'object') continue;
      const keys = templateStorageKeys(template.key);

      const subject = String(entry.subject ?? '').trim();
      if (!subject) {
        errors.push(`${template.label}: l’oggetto è obbligatorio.`);
      } else if (subject.length > EMAIL_SUBJECT_MAX) {
        errors.push(`${template.label}: oggetto massimo ${EMAIL_SUBJECT_MAX} caratteri.`);
      } else {
        const subjectError = validateTemplatePlaceholders(
          subject,
          template.placeholders,
          `${template.label} (oggetto)`,
        );
        if (subjectError) errors.push(subjectError);
        else values[keys.subject] = subject;
      }

      if (!template.subjectOnly) {
        const templateBody = String(entry.body ?? '').trim();
        if (!templateBody) {
          errors.push(`${template.label}: il corpo è obbligatorio.`);
        } else if (templateBody.length > EMAIL_BODY_MAX) {
          errors.push(`${template.label}: corpo massimo ${EMAIL_BODY_MAX} caratteri.`);
        } else {
          const bodyError = validateTemplatePlaceholders(
            templateBody,
            template.placeholders,
            `${template.label} (corpo)`,
          );
          if (bodyError) errors.push(bodyError);
          else values[keys.body] = templateBody;
        }
      }
    }
  }

  return { errors, values };
}

export default function registerStaffSettingsRoutes(router, context, route) {
  // ------------------------------------------ GET /staff/settings
  router.get(
    '/staff/settings',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      res.json(await settingsResponse(context, schema));
    }),
  );

  // ------------------------------------------ PATCH /staff/settings
  router.patch(
    '/staff/settings',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const { errors, values } = validatePayload(req.body);
      if (errors.length) {
        return sendError(res, 400, errors[0], { errors });
      }
      if (!Object.keys(values).length) {
        return sendError(res, 400, 'Nessuna impostazione da salvare.');
      }

      const rows = await readAll(context, schema, 'impostazioni');
      const byKey = new Map(rows.map((row) => [row.chiave, row]));
      const service = makeService(context, schema, 'impostazioni');

      for (const [key, value] of Object.entries(values)) {
        const existing = byKey.get(key);
        if (existing) {
          await service.updateOne(existing.id, { valore: value });
        } else {
          await service.createOne({ chiave: key, valore: value });
        }
      }

      res.json({
        message: 'Impostazioni salvate.',
        ...(await settingsResponse(context, schema)),
      });
    }),
  );
}
