/**
 * Piccolo client Directus per gli script di bootstrap/seed.
 * Non contiene segreti: legge le credenziali da `.env` (mai committato).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, '..', '..');

/** Carica `.env` senza sovrascrivere variabili già presenti nell'ambiente. */
export function loadEnv(file = path.join(repoRoot, '.env')) {
  if (fs.existsSync(file)) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (!match) continue;
      const [, key, rawValue] = match;
      let value = rawValue;
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
  return process.env;
}

export function baseUrl() {
  return (process.env.DIRECTUS_URL || 'http://127.0.0.1:8057').replace(/\/$/, '');
}

/** Chiamata JSON alle API Directus. Lancia un errore leggibile in caso di status >= 400. */
export async function request(pathname, { method = 'GET', token, body, expectStatus } = {}) {
  const headers = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl()}${pathname}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  const allowed = expectStatus ? [].concat(expectStatus) : [];
  if (!response.ok && !allowed.includes(response.status)) {
    const message = data?.errors?.[0]?.message || data?.message || response.statusText;
    const error = new Error(`${method} ${pathname} → ${response.status}: ${message}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return { status: response.status, data };
}

export async function login() {
  loadEnv();
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL e ADMIN_PASSWORD devono essere presenti in .env');
  }
  const { data, status } = await request('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  if (status !== 200 || !data?.data?.access_token) {
    throw new Error('Login Directus fallito: controlla ADMIN_EMAIL/ADMIN_PASSWORD in .env');
  }
  return data.data.access_token;
}

export async function waitForDirectus({ attempts = 40, delayMs = 1500 } = {}) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const { status } = await request('/server/health');
      if (status === 200) return true;
    } catch {
      // Directus può essere ancora in avvio.
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  throw new Error(`Directus non raggiungibile su ${baseUrl()}`);
}

export const collectionsEndpoint = '/collections';

/** GET paginato semplice: restituisce tutti gli item di una collezione. */
export async function fetchAll(collection, token, query = '') {
  const suffix = query ? `&${query}` : '';
  const { data } = await request(`/items/${collection}?limit=-1${suffix}`, { token });
  return data?.data ?? [];
}
