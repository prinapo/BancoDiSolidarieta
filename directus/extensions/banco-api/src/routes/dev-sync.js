import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  readAll,
  requireLevel,
  sendError,
} from '../shared.js';

const SYNC_ROOT = '/tmp/banco-dev-sync';
const SNAPSHOT_RE = /^prod-[0-9TZ-]+$/;
const COLLECTIONS = [
  'assistiti',
  'volontari',
  'calendario_aperture',
  'eventi_calendario',
  'assegnazioni',
  'eccezioni_calendario',
  'iscrizioni_eventi',
  'prenotazioni',
  'consegne',
];
const JSON_FIELDS = {
  prenotazioni: ['famiglie'],
};

function enabled() {
  return String(process.env.DEV_SYNC_ENABLED || '').toLowerCase() === 'true';
}

function configured() {
  return enabled() && Boolean(process.env.PROD_SYNC_URL) && Boolean(process.env.PROD_SYNC_TOKEN);
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

async function productionItems(collection) {
  const base = String(process.env.PROD_SYNC_URL || '').replace(/\/$/, '');
  const response = await fetch(`${base}/items/${collection}?limit=-1`, {
    headers: {
      Authorization: `Bearer ${process.env.PROD_SYNC_TOKEN}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(45000),
  });
  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const message = payload?.errors?.[0]?.message || payload?.message || response.statusText;
    throw new Error(`Produzione ${collection}: ${response.status} ${message}`);
  }
  return Array.isArray(payload?.data) ? payload.data : [];
}

function prepareRow(collection, row) {
  const prepared = { ...row };
  for (const field of JSON_FIELDS[collection] || []) {
    if (Array.isArray(prepared[field]) || (prepared[field] && typeof prepared[field] === 'object')) {
      prepared[field] = JSON.stringify(prepared[field]);
    }
  }
  return prepared;
}

async function writeCollection(dir, collection, rows) {
  await writeFile(
    path.join(dir, `${collection}.json`),
    `${JSON.stringify(rows)}\n`,
    { mode: 0o600 },
  );
}

async function readCollection(dir, collection) {
  const raw = await readFile(path.join(dir, `${collection}.json`), 'utf8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error(`Snapshot non valido per ${collection}.`);
  return parsed;
}

export default function registerDevSyncRoutes(router, context, route) {
  router.get(
    '/dev/sync/status',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      res.json({ enabled: enabled(), configured: configured() });
    }),
  );

  router.post(
    '/dev/sync/download',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      if (!enabled()) return sendError(res, 404, 'Sync di sviluppo disabilitato.');
      if (!configured()) {
        return sendError(res, 503, 'Configurare PROD_SYNC_URL e PROD_SYNC_TOKEN nel server di sviluppo.');
      }

      const id = `prod-${stamp()}`;
      const dir = path.join(SYNC_ROOT, id);
      await mkdir(dir, { recursive: true, mode: 0o700 });

      const counts = {};
      let createdAt = null;
      try {
        for (const collection of COLLECTIONS) {
          const rows = await productionItems(collection);
          counts[collection] = rows.length;
          await writeCollection(dir, collection, rows);
        }
        createdAt = new Date().toISOString();
        await writeFile(
          path.join(dir, 'manifest.json'),
          `${JSON.stringify({ id, createdAt, source: 'produzione', counts })}\n`,
          { mode: 0o600 },
        );
      } catch (error) {
        context.logger.error(`[banco-api] sync download fallito: ${error.message}`);
        return sendError(res, 502, `Download da produzione fallito: ${error.message}`);
      }

      res.status(201).json({ dir: id, counts, createdAt, source: 'produzione' });
    }),
  );

  router.post(
    '/dev/sync/import',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      if (!enabled()) return sendError(res, 404, 'Sync di sviluppo disabilitato.');

      const id = String(req.body?.dir || '').trim();
      if (!SNAPSHOT_RE.test(id)) return sendError(res, 400, 'Snapshot non valido.');
      const dir = path.join(SYNC_ROOT, id);

      let snapshot = {};
      try {
        for (const collection of COLLECTIONS) {
          snapshot[collection] = await readCollection(dir, collection);
        }
      } catch (error) {
        return sendError(res, 404, `Snapshot non trovato o incompleto: ${error.message}`);
      }

      const schema = await context.getSchema();
      const backupId = `dev-${stamp()}`;
      const backupDir = path.join(SYNC_ROOT, 'backups', backupId);
      await mkdir(backupDir, { recursive: true, mode: 0o700 });
      const backupCounts = {};
      for (const collection of COLLECTIONS) {
        const rows = await readAll(context, schema, collection);
        backupCounts[collection] = rows.length;
        await writeCollection(backupDir, collection, rows);
      }
      await writeFile(
        path.join(backupDir, 'manifest.json'),
        `${JSON.stringify({ id: backupId, createdAt: new Date().toISOString(), counts: backupCounts })}\n`,
        { mode: 0o600 },
      );

      try {
        await context.database.transaction(async (trx) => {
          await trx.raw('SET LOCAL session_replication_role = replica');
          await trx.raw(`TRUNCATE TABLE ${COLLECTIONS.join(', ')} RESTART IDENTITY CASCADE`);
          for (const collection of COLLECTIONS) {
            const rows = snapshot[collection].map((row) => prepareRow(collection, row));
            for (let index = 0; index < rows.length; index += 100) {
              await trx(collection).insert(rows.slice(index, index + 100));
            }
          }
          // Gli utenti di produzione non esistono in development.
          await trx('volontari').update({ user_id: null });
        });
      } catch (error) {
        context.logger.error(`[banco-api] sync import fallito: ${error.message}`);
        return sendError(res, 500, `Import in development fallito: ${error.message}`);
      }

      res.json({
        message: 'Dati di produzione caricati in development.',
        backup: backupId,
        counts: Object.fromEntries(
          COLLECTIONS.map((collection) => [collection, snapshot[collection].length]),
        ),
      });
    }),
  );
}
