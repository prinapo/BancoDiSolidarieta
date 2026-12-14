#!/usr/bin/env node
/**
 * Crea i ruoli e le policy Directus dei tre livelli applicativi.
 *
 *   Volontario  → livello `volontario`
 *   Manager     → livello `manager`
 *   Admin       → livello `admin`
 *
 * Per ogni livello crea/aggiorna una policy e un ruolo con lo stesso nome,
 * collega ruolo e policy tramite `/access` e imposta la sola lettura del
 * proprio utente su `directus_users`.
 *
 * Tutti e tre hanno `admin_access = false` e `app_access = false`: non possono
 * accedere all'interfaccia Directus. Il ruolo `Administrator` esistente
 * (admin_access = true) resta invariato e vale come livello `admin` lato API.
 *
 * Idempotente: può essere rieseguito senza creare duplicati.
 * Non assegna i ruoli a nessun utente (men che meno agli admin).
 *
 * Uso:
 *   DIRECTUS_TOKEN=... node scripts/bootstrap-roles.mjs
 *   # oppure, con ADMIN_EMAIL/ADMIN_PASSWORD in .env
 *   node scripts/bootstrap-roles.mjs
 */
import { login, loadEnv, request } from './lib/directus.mjs';

const LEVELS = [
  {
    name: 'Volontario',
    icon: 'volunteer_activism',
    description: 'Livello volontario: usa il link pubblico, nessun accesso staff.',
  },
  {
    name: 'Manager',
    icon: 'supervisor_account',
    description: 'Livello manager: distribuzione, check-in e assegnazioni.',
  },
  {
    name: 'Admin',
    icon: 'admin_panel_settings',
    description: 'Livello admin: tutta l’app, utenti, calendario e statistiche.',
  },
];

const USER_FIELDS = 'id,first_name,last_name,email,role,status,must_change_password';
const OWN_USER_FILTER = { id: { _eq: '$CURRENT_USER' } };

async function tokenFromEnv() {
  loadEnv();
  if (process.env.DIRECTUS_TOKEN) return process.env.DIRECTUS_TOKEN;
  return login();
}

async function listPolicies(token) {
  const { data } = await request('/policies?limit=-1', { token });
  return data?.data ?? [];
}

async function listRoles(token) {
  const { data } = await request('/roles?limit=-1', { token });
  return data?.data ?? [];
}

async function listAccess(token) {
  const { data } = await request('/access?limit=-1', { token });
  return data?.data ?? [];
}

async function ensurePolicy(token, definition, policies) {
  const existing = policies.find((policy) => policy.name === definition.name);
  const body = {
    name: definition.name,
    icon: definition.icon,
    description: definition.description,
    admin_access: false,
    app_access: false,
  };
  if (existing) {
    const needsUpdate =
      existing.admin_access !== false ||
      existing.app_access !== false ||
      existing.icon !== definition.icon ||
      existing.description !== definition.description;
    if (needsUpdate) {
      const { data } = await request(`/policies/${existing.id}`, {
        method: 'PATCH',
        token,
        body,
      });
      console.log(`= policy «${definition.name}» aggiornata`);
      return data?.data ?? { ...existing, ...body };
    }
    console.log(`= policy «${definition.name}» già presente`);
    return existing;
  }
  const { data } = await request('/policies', { method: 'POST', token, body });
  console.log(`+ policy «${definition.name}» creata`);
  return data?.data;
}

async function ensureRole(token, definition, roles) {
  const existing = roles.find((role) => role.name === definition.name);
  const body = {
    name: definition.name,
    icon: definition.icon,
    description: definition.description,
  };
  if (existing) {
    if (existing.icon !== definition.icon || existing.description !== definition.description) {
      const { data } = await request(`/roles/${existing.id}`, {
        method: 'PATCH',
        token,
        body,
      });
      console.log(`= ruolo «${definition.name}» aggiornato`);
      return data?.data ?? { ...existing, ...body };
    }
    console.log(`= ruolo «${definition.name}» già presente`);
    return existing;
  }
  const { data } = await request('/roles', { method: 'POST', token, body });
  console.log(`+ ruolo «${definition.name}» creato`);
  return data?.data;
}

async function ensureAccess(token, role, policy, accesses) {
  const existing = accesses.find((access) => access.role === role.id && access.policy === policy.id);
  if (existing) {
    console.log(`= access ${role.name} ↔ ${policy.name} già presente`);
    return existing;
  }
  const { data } = await request('/access', {
    method: 'POST',
    token,
    body: { role: role.id, policy: policy.id, sort: null },
  });
  console.log(`+ access ${role.name} ↔ ${policy.name} creato`);
  return data?.data;
}

async function ensureOwnUserReadPermission(token, policy) {
  const { data } = await request(
    `/permissions?limit=-1&filter[policy][_eq]=${policy.id}&filter[collection][_eq]=directus_users&filter[action][_eq]=read`,
    { token },
  );
  const existing = (data?.data ?? [])[0] || null;
  const body = {
    policy: policy.id,
    collection: 'directus_users',
    action: 'read',
    permissions: OWN_USER_FILTER,
    validation: null,
    presets: null,
    fields: USER_FIELDS,
  };
  if (existing) {
    const { data: updated } = await request(`/permissions/${existing.id}`, {
      method: 'PATCH',
      token,
      body,
    });
    console.log(`= permesso lettura proprio utente «${policy.name}» aggiornato`);
    return updated?.data ?? existing;
  }
  const { data: created } = await request('/permissions', { method: 'POST', token, body });
  console.log(`+ permesso lettura proprio utente «${policy.name}» creato`);
  return created?.data;
}

async function main() {
  console.log('BancoDiSolidarieta — bootstrap ruoli e policy Directus');
  const token = await tokenFromEnv();
  if (!token) throw new Error('Nessun token: imposta DIRECTUS_TOKEN oppure ADMIN_EMAIL/ADMIN_PASSWORD.');

  const [policies, roles, accesses] = await Promise.all([
    listPolicies(token),
    listRoles(token),
    listAccess(token),
  ]);

  const result = [];
  for (const definition of LEVELS) {
    const policy = await ensurePolicy(token, definition, policies);
    const role = await ensureRole(token, definition, roles);
    await ensureAccess(token, role, policy, accesses);
    await ensureOwnUserReadPermission(token, policy);
    result.push({ level: definition.name.toLowerCase(), role, policy });
  }

  console.log('\nRisultato:');
  for (const row of result) {
    console.log(`  ${row.level.padEnd(10)} ruolo=${row.role.id}  policy=${row.policy.id}`);
  }
  console.log('\nNessun ruolo assegnato agli utenti esistenti.');
  console.log('Ruoli e policy pronti.');
}

main().catch((error) => {
  console.error('\nBootstrap ruoli fallito:', error.message);
  if (error.data) console.error(JSON.stringify(error.data, null, 2));
  process.exit(1);
});
