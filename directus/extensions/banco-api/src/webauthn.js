/**
 * WebAuthn / passkey per lo staff del Banco di Solidarietà.
 *
 * Directus non supporta le passkey: questo modulo aggiunge le cerimonie
 * WebAuthn e, dopo la verifica, crea una sessione Directus (refresh token)
 * che l'app scambia con /auth/refresh come un login normale.
 *
 * Le credenziali sono salvate in `directus_users.auth_data.webauthn`:
 * niente nuove collezioni/permessi, e restano leggibili solo all'admin.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';

const RP_NAME = 'Banco di Solidarietà';
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_LABEL = 60;

function makeError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function route(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      const status = error.status || 500;
      res.status(status).json({ message: status >= 500 ? 'Errore interno del server.' : error.message });
    }
  };
}

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

function challengeSecret() {
  const secret = process.env.WEBAUTHN_SECRET || process.env.SECRET;
  if (!secret) throw makeError(500, 'Configurazione WebAuthn mancante.');
  return secret;
}

export function signChallenge(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', challengeSecret()).update(body).digest('base64url');
  return `${body}.${signature}`;
}

export function verifyChallenge(token) {
  const [body, signature] = String(token || '').split('.');
  if (!body || !signature) throw makeError(400, 'Challenge WebAuthn non valida.');
  const expected = createHmac('sha256', challengeSecret()).update(body).digest('base64url');
  const received = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (received.length !== wanted.length || !timingSafeEqual(received, wanted)) {
    throw makeError(400, 'Challenge WebAuthn non valida.');
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    throw makeError(400, 'Challenge WebAuthn non valida.');
  }
  if (!payload.exp || payload.exp < Date.now()) {
    throw makeError(400, 'Challenge WebAuthn scaduta. Riprova.');
  }
  return payload;
}

export function allowedOrigins() {
  const raw = process.env.WEBAUTHN_ALLOWED_ORIGINS || process.env.CORS_ORIGIN || '';
  return raw
    .split(',')
    .map((value) => value.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function requestOrigin(req) {
  const origin = String(req.get('origin') || '').trim().replace(/\/$/, '');
  if (!origin || !allowedOrigins().includes(origin)) {
    throw makeError(403, 'Origine non autorizzata per WebAuthn.');
  }
  return origin;
}

export function rpIdFor(origin) {
  return new URL(origin).hostname;
}

export function parseTtlMs(value, fallback = DEFAULT_SESSION_TTL_MS) {
  if (value === null || value === undefined || value === '') return fallback;
  const text = String(value).trim();
  if (/^\d+$/.test(text)) return Number(text) * 1000;
  const match = text.match(/^(\d+)([smhd])$/i);
  if (!match) return fallback;
  const multiplier = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2].toLowerCase()];
  return Number(match[1]) * multiplier;
}

function sessionTtlMs() {
  return parseTtlMs(process.env.WEBAUTHN_SESSION_TTL || process.env.REFRESH_TOKEN_TTL);
}

function parseAuthData(value) {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof value === 'object' ? value : {};
}

function credentialsOf(user) {
  const authData = parseAuthData(user?.auth_data);
  return Array.isArray(authData.webauthn) ? authData.webauthn : [];
}

function deviceLabel(req) {
  const ua = String(req.get('user-agent') || '');
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone / iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Dispositivo';
}

export function sanitizeLabel(value, req) {
  const label = String(value ?? '').trim().slice(0, MAX_LABEL);
  return label || deviceLabel(req);
}

function publicCredential(credential) {
  return {
    id: credential.id,
    label: credential.label || 'Dispositivo',
    createdAt: credential.createdAt || null,
    lastUsedAt: credential.lastUsedAt || null,
    transports: credential.transports || [],
  };
}

async function findUserByEmail(context, email) {
  return context
    .database('directus_users')
    .select('id', 'email', 'first_name', 'last_name', 'role', 'status', 'auth_data')
    .whereRaw('lower(email) = ?', [email])
    .first();
}

async function findUserById(context, id) {
  return context
    .database('directus_users')
    .select('id', 'email', 'first_name', 'last_name', 'role', 'status', 'auth_data')
    .where({ id })
    .first();
}

async function saveCredentials(context, user, credentials) {
  const authData = { ...parseAuthData(user.auth_data), webauthn: credentials };
  await context.database('directus_users').where({ id: user.id }).update({ auth_data: authData });
}

function requireStaff(req, res) {
  const user = req.accountability?.user;
  if (!user) {
    res.status(401).json({ message: 'Autenticazione staff richiesta.' });
    return null;
  }
  return user;
}

export function registerWebAuthn(router, context) {
  // ------------------------------------------------- registrazione (staff)
  router.post(
    '/webauthn/register/options',
    route(async (req, res) => {
      const userId = requireStaff(req, res);
      if (!userId) return;
      const user = await findUserById(context, userId);
      if (!user || user.status !== 'active') throw makeError(403, 'Utente non attivo.');
      if (!user.email) throw makeError(400, 'Utente senza email.');

      const origin = requestOrigin(req);
      const rpID = rpIdFor(origin);
      const credentials = credentialsOf(user);
      const options = await generateRegistrationOptions({
        rpName: RP_NAME,
        rpID,
        userID: Buffer.from(user.id),
        userName: user.email,
        userDisplayName: [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email,
        attestationType: 'none',
        excludeCredentials: credentials.map((credential) => ({
          id: credential.id,
          transports: credential.transports || [],
        })),
        authenticatorSelection: {
          residentKey: 'preferred',
          userVerification: 'required',
          authenticatorAttachment: 'platform',
        },
        timeout: 60_000,
      });

      const challengeToken = signChallenge({
        ch: options.challenge,
        u: user.id,
        t: 'reg',
        o: origin,
        r: rpID,
        exp: Date.now() + CHALLENGE_TTL_MS,
      });
      res.json({ options, challengeToken });
    }),
  );

  router.post(
    '/webauthn/register/verify',
    route(async (req, res) => {
      const userId = requireStaff(req, res);
      if (!userId) return;
      const challenge = verifyChallenge(req.body?.challengeToken);
      if (challenge.t !== 'reg' || challenge.u !== userId) {
        throw makeError(400, 'Challenge WebAuthn non valida.');
      }
      const user = await findUserById(context, userId);
      if (!user || user.status !== 'active') throw makeError(403, 'Utente non attivo.');

      const verification = await verifyRegistrationResponse({
        response: req.body?.response,
        expectedChallenge: challenge.ch,
        expectedOrigin: challenge.o,
        expectedRPID: challenge.r,
        requireUserVerification: true,
      }).catch(() => {
        throw makeError(400, 'Registrazione della passkey non valida.');
      });
      if (!verification.verified || !verification.registrationInfo) {
        throw makeError(400, 'Registrazione della passkey non valida.');
      }

      const { credential } = verification.registrationInfo;
      const stored = {
        id: credential.id,
        publicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter || 0,
        transports: credential.transports || [],
        label: sanitizeLabel(req.body?.label, req),
        createdAt: new Date().toISOString(),
        lastUsedAt: null,
      };
      const credentials = credentialsOf(user).filter((item) => item.id !== stored.id);
      if (credentials.length >= 10) {
        throw makeError(400, 'Troppi dispositivi registrati. Rimuovine uno prima di aggiungerne altri.');
      }
      credentials.push(stored);
      await saveCredentials(context, user, credentials);

      res.status(201).json({ credential: publicCredential(stored) });
    }),
  );

  // ------------------------------------------------------- login (pubblico)
  router.post(
    '/webauthn/login/options',
    route(async (req, res) => {
      const email = normalizeEmail(req.body?.email);
      if (!EMAIL.test(email)) throw makeError(400, 'Email non valida.');
      const user = await findUserByEmail(context, email);
      const credentials = credentialsOf(user);
      if (!user || user.status !== 'active' || credentials.length === 0) {
        throw makeError(404, 'Nessuna passkey registrata per questo account.');
      }

      const origin = requestOrigin(req);
      const rpID = rpIdFor(origin);
      const options = await generateAuthenticationOptions({
        rpID,
        allowCredentials: credentials.map((credential) => ({
          id: credential.id,
          transports: credential.transports || [],
        })),
        userVerification: 'required',
        timeout: 60_000,
      });
      const challengeToken = signChallenge({
        ch: options.challenge,
        u: user.id,
        t: 'auth',
        o: origin,
        r: rpID,
        exp: Date.now() + CHALLENGE_TTL_MS,
      });
      res.json({ options, challengeToken });
    }),
  );

  router.post(
    '/webauthn/login/verify',
    route(async (req, res) => {
      const challenge = verifyChallenge(req.body?.challengeToken);
      if (challenge.t !== 'auth') throw makeError(400, 'Challenge WebAuthn non valida.');
      const user = await findUserById(context, challenge.u);
      if (!user || user.status !== 'active') throw makeError(403, 'Utente non attivo.');

      const credentialId = String(req.body?.response?.id || '');
      const credentials = credentialsOf(user);
      const stored = credentials.find((credential) => credential.id === credentialId);
      if (!stored) throw makeError(400, 'Passkey non riconosciuta.');

      const verification = await verifyAuthenticationResponse({
        response: req.body?.response,
        expectedChallenge: challenge.ch,
        expectedOrigin: challenge.o,
        expectedRPID: challenge.r,
        credential: {
          id: stored.id,
          publicKey: Buffer.from(stored.publicKey, 'base64url'),
          counter: stored.counter || 0,
          transports: stored.transports || [],
        },
        requireUserVerification: true,
      }).catch(() => {
        throw makeError(401, 'Verifica della passkey non riuscita.');
      });
      if (!verification.verified) throw makeError(401, 'Verifica della passkey non riuscita.');

      stored.counter = verification.authenticationInfo.newCounter;
      stored.lastUsedAt = new Date().toISOString();
      await saveCredentials(context, user, credentials);

      const refreshToken = randomBytes(32).toString('base64url');
      await context.database('directus_sessions').insert({
        token: refreshToken,
        user: user.id,
        expires: new Date(Date.now() + sessionTtlMs()),
        ip: req.ip ? String(req.ip).slice(0, 64) : null,
        user_agent: req.get('user-agent')?.slice(0, 1024) || null,
        origin: challenge.o,
      });

      res.json({
        refresh_token: refreshToken,
        user: {
          id: user.id,
          email: user.email,
          first_name: user.first_name,
          last_name: user.last_name,
          role: user.role,
        },
      });
    }),
  );

  // ------------------------------------------------- gestione dispositivi
  router.get(
    '/webauthn/credentials',
    route(async (req, res) => {
      const userId = requireStaff(req, res);
      if (!userId) return;
      const user = await findUserById(context, userId);
      if (!user) throw makeError(404, 'Utente non trovato.');
      res.json({ credentials: credentialsOf(user).map(publicCredential) });
    }),
  );

  router.delete(
    '/webauthn/credentials/:id',
    route(async (req, res) => {
      const userId = requireStaff(req, res);
      if (!userId) return;
      const user = await findUserById(context, userId);
      if (!user) throw makeError(404, 'Utente non trovato.');
      const credentials = credentialsOf(user);
      const next = credentials.filter((credential) => credential.id !== req.params.id);
      if (next.length === credentials.length) throw makeError(404, 'Passkey non trovata.');
      await saveCredentials(context, user, next);
      res.json({ removed: true });
    }),
  );
}
