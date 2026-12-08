#!/usr/bin/env node
/**
 * Seed demo per BancoDiSolidarieta, solo dati finti italiani.
 *
 * Idempotente per chiavi naturali (codice, email, chiave) e per marcatori
 * nelle note. Uso: node scripts/seed.mjs
 */
import {
  fetchAll,
  login,
  request,
  waitForDirectus,
} from './lib/directus.mjs';

const TZ = 'Europe/Rome';
const HORIZON_DAYS = 10;

function todayRome() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseDate(date) {
  return new Date(`${date}T12:00:00Z`);
}

function formatDate(value) {
  return value.toISOString().slice(0, 10);
}

function addDays(date, days) {
  const value = parseDate(date);
  value.setUTCDate(value.getUTCDate() + days);
  return formatDate(value);
}

function diffDays(from, to) {
  return Math.round((parseDate(to) - parseDate(from)) / 86400000);
}

function weekStart(date) {
  const value = parseDate(date);
  const iso = ((value.getUTCDay() + 6) % 7) + 1;
  return addDays(date, -(iso - 1));
}

function isoDay(date) {
  return ((parseDate(date).getUTCDay() + 6) % 7) + 1;
}

function addMinutes(time, minutes) {
  const [hours, mins] = time.split(':').map(Number);
  const total = hours * 60 + mins + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function regularDates(calendar, from, to) {
  const start = calendar.data_inizio;
  if (!start) return [];
  const interval = Math.max(1, Number(calendar.intervallo_settimane) || 1);
  const days = String(calendar.giorni_settimana || '')
    .split(',')
    .map((value) => Number(value.trim()))
    .filter((value) => value >= 1 && value <= 7);
  const endLimit = calendar.data_fine && calendar.data_fine < to ? calendar.data_fine : to;
  const anchor = weekStart(start);
  const dates = [];
  let cursor = anchor;
  if (from > anchor) {
    const weeks = Math.floor(diffDays(anchor, from) / 7);
    cursor = addDays(anchor, Math.floor(weeks / interval) * interval * 7);
  }
  for (; cursor <= endLimit; cursor = addDays(cursor, interval * 7)) {
    for (const day of days) {
      const date = addDays(cursor, day - 1);
      if (date >= start && date >= from && date <= endLimit) dates.push(date);
    }
  }
  return [...new Set(dates)].sort();
}

function nextWeekdayDates(fromDate, weekdays, count) {
  const wanted = new Set(weekdays);
  const dates = [];
  let cursor = addDays(fromDate, 1);
  for (let i = 0; i < 60 && dates.length < count; i += 1) {
    if (wanted.has(isoDay(cursor))) dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

const table = (collection) => `items/${collection}`;

function createClient(token, initial) {
  const cache = new Map(Object.entries(initial));
  return {
    async list(collection) {
      if (!cache.has(collection)) cache.set(collection, await fetchAll(collection, token));
      return cache.get(collection);
    },
    async create(collection, payload) {
      const { data } = await request(`/${table(collection)}`, { method: 'POST', token, body: payload });
      const item = data.data;
      cache.get(collection)?.push(item);
      return item;
    },
    async update(collection, id, payload) {
      const { data } = await request(`/${table(collection)}/${id}`, { method: 'PATCH', token, body: payload });
      const item = data.data;
      const list = cache.get(collection);
      const index = list?.findIndex((entry) => entry.id === id) ?? -1;
      if (list && index >= 0) list[index] = item;
      return item;
    },
  };
}

async function main() {
  console.log('BancoDiSolidarieta — seed dati demo');
  await waitForDirectus();
  const token = await login();
  const collections = [
    'assistiti',
    'volontari',
    'assegnazioni',
    'calendario_aperture',
    'eccezioni_calendario',
    'eventi_calendario',
    'iscrizioni_eventi',
    'prenotazioni',
    'consegne',
    'impostazioni',
  ];
  const initial = {};
  for (const collection of collections) initial[collection] = await fetchAll(collection, token);
  const db = createClient(token, initial);

  // ---------------------------------------------------------------- Assistiti
  const assistiti = [
    { codice: 'FAM-001', nome_referente: 'Famiglia Rossi', tipo: 'famiglia', stato: 'attivo', indirizzo: 'Via Roma 12, Bologna', telefono: '051 0000001', note: 'Nucleo con due bambini piccoli.' },
    { codice: 'FAM-002', nome_referente: 'Famiglia Bianchi', tipo: 'famiglia', stato: 'attivo', indirizzo: 'Via Verdi 8, Bologna', telefono: '051 0000002', note: null },
    { codice: 'FAM-003', nome_referente: 'Mario Verdi', tipo: 'singolo', stato: 'attivo', indirizzo: 'Piazza Maggiore 3, Bologna', telefono: '333 0000003', note: null },
    { codice: 'FAM-004', nome_referente: 'Famiglia Esposito', tipo: 'famiglia', stato: 'attivo', indirizzo: 'Via Mazzini 21, Bologna', telefono: '051 0000004', note: 'Ritiro indicativamente il mercoledì.' },
    { codice: 'FAM-005', nome_referente: 'Anna Romano', tipo: 'singolo', stato: 'attivo', indirizzo: 'Via Garibaldi 5, Bologna', telefono: '333 0000005', note: null },
    { codice: 'FAM-006', nome_referente: 'Famiglia Ferrari', tipo: 'famiglia', stato: 'attivo', indirizzo: 'Via Marconi 44, Bologna', telefono: '051 0000006', note: null },
    { codice: 'FAM-007', nome_referente: 'Famiglia Colombo', tipo: 'famiglia', stato: 'sospeso', indirizzo: 'Via dell’Indipendenza 7, Bologna', telefono: '051 0000007', note: 'Sospesa in attesa di aggiornamento ISEE.' },
    { codice: 'FAM-008', nome_referente: 'Famiglia Ricci', tipo: 'famiglia', stato: 'attivo', indirizzo: 'Via Zamboni 19, Bologna', telefono: '051 0000008', note: null },
    { codice: 'FAM-009', nome_referente: 'Luca Marino', tipo: 'singolo', stato: 'terminato', indirizzo: 'Via San Vitale 2, Bologna', telefono: '333 0000009', note: 'Trasferito fuori città.' },
    { codice: 'FAM-010', nome_referente: 'Famiglia Greco', tipo: 'famiglia', stato: 'attivo', indirizzo: 'Via Saragozza 88, Bologna', telefono: '051 0000010', note: null },
    { codice: 'FAM-011', nome_referente: 'Elena Bruno', tipo: 'singolo', stato: 'sospeso', indirizzo: 'Via Toscana 14, Bologna', telefono: '333 0000011', note: 'Sospensione temporanea.' },
    { codice: 'FAM-012', nome_referente: 'Famiglia Gallo', tipo: 'famiglia', stato: 'attivo', indirizzo: 'Via Murri 30, Bologna', telefono: '051 0000012', note: null },
  ];

  const currentAssistiti = await db.list('assistiti');
  const demoCodes = new Set(assistiti.map((item) => item.codice));
  const demoByName = new Map(assistiti.map((item) => [item.codice, item.nome_referente]));
  const nonDemo = currentAssistiti.filter((item) => !demoCodes.has(item.codice));
  const conflicts = currentAssistiti.filter(
    (item) =>
      demoByName.has(item.codice) && demoByName.get(item.codice) !== item.nome_referente,
  );
  if (nonDemo.length || conflicts.length) {
    console.error(
      'Seed interrotto: il database contiene anagrafica non demo. Usa un ambiente vuoto o ripristina un backup.',
    );
    process.exit(1);
  }

  const assistitoByCodice = new Map();
  for (const payload of assistiti) {
    const existing = (await db.list('assistiti')).find((item) => item.codice === payload.codice);
    const item = existing
      ? await db.update('assistiti', existing.id, payload)
      : await db.create('assistiti', payload);
    assistitoByCodice.set(payload.codice, item);
  }
  console.log(`✓ assistiti: ${assistiti.length}`);

  // ---------------------------------------------------------------- Volontari
  const volontari = [
    { nome: 'Mario Rossi', email: 'mario.rossi@example.org', telefono: '333 1000001', stato: 'attivo' },
    { nome: 'Giulia Bianchi', email: 'giulia.bianchi@example.org', telefono: '333 1000002', stato: 'attivo' },
    { nome: 'Luca Verdi', email: 'luca.verdi@example.org', telefono: '333 1000003', stato: 'attivo' },
    { nome: 'Anna Esposito', email: 'anna.esposito@example.org', telefono: '333 1000004', stato: 'attivo' },
    { nome: 'Paolo Romano', email: 'paolo.romano@example.org', telefono: '333 1000005', stato: 'attivo' },
    { nome: 'Chiara Colombo', email: 'chiara.colombo@example.org', telefono: '333 1000006', stato: 'da_verificare' },
  ];

  const volontarioByEmail = new Map();
  for (const payload of volontari) {
    const existing = (await db.list('volontari')).find((item) => item.email === payload.email);
    const item = existing
      ? await db.update('volontari', existing.id, payload)
      : await db.create('volontari', payload);
    volontarioByEmail.set(payload.email, item);
  }
  console.log(`✓ volontari: ${volontari.length}`);

  // -------------------------------------------------------------- Assegnazioni
  const assegnazioni = [
    ['mario.rossi@example.org', 'FAM-001', 'referente'],
    ['giulia.bianchi@example.org', 'FAM-002', 'referente'],
    ['luca.verdi@example.org', 'FAM-003', 'referente'],
    ['anna.esposito@example.org', 'FAM-004', 'referente'],
    ['paolo.romano@example.org', 'FAM-005', 'referente'],
    ['mario.rossi@example.org', 'FAM-006', 'referente'],
    ['giulia.bianchi@example.org', 'FAM-008', 'referente'],
    ['anna.esposito@example.org', 'FAM-010', 'referente'],
    ['luca.verdi@example.org', 'FAM-012', 'referente'],
  ];
  const existingAssegnazioni = await db.list('assegnazioni');
  for (const [email, codice, ruolo] of assegnazioni) {
    const volontario = volontarioByEmail.get(email);
    const assistito = assistitoByCodice.get(codice);
    const exists = existingAssegnazioni.some(
      (item) => item.volontario === volontario.id && item.assistito === assistito.id && item.ruolo === ruolo,
    );
    if (!exists) {
      await db.create('assegnazioni', { volontario: volontario.id, assistito: assistito.id, ruolo });
    }
  }
  console.log(`✓ assegnazioni: ${assegnazioni.length}`);

  // ---------------------------------------------------------------- Impostazioni
  const impostazioni = {
    giorni_visibilita: '10',
    admin_email: 'admin@banco.local',
    link_pubblico_slug: 'banco-demo',
  };
  for (const [chiave, valore] of Object.entries(impostazioni)) {
    const existing = (await db.list('impostazioni')).find((item) => item.chiave === chiave);
    if (existing) await db.update('impostazioni', existing.id, { valore });
    else await db.create('impostazioni', { chiave, valore });
  }
  console.log('✓ impostazioni');

  // ---------------------------------------------------------------- Calendario
  const today = todayRome();
  const weekStartDate = weekStart(today);
  const calendarPayload = {
    nome: 'Apertura ordinaria',
    giorni_settimana: '2,3',
    intervallo_settimane: 2,
    data_fine: null,
    ora_inizio: '09:00',
    ora_fine: '10:30',
    slot_minuti: 3,
    max_per_slot: 3,
    attivo: true,
  };
  let calendario = (await db.list('calendario_aperture')).find((item) => item.nome === calendarPayload.nome);
  if (calendario) {
    const { data_inizio, ...updates } = calendarPayload;
    calendario = await db.update('calendario_aperture', calendario.id, {
      ...updates,
      data_inizio: calendario.data_inizio || weekStartDate,
    });
  } else {
    calendario = await db.create('calendario_aperture', { ...calendarPayload, data_inizio: weekStartDate });
  }
  console.log(`✓ calendario (inizio ${calendario.data_inizio})`);

  // Occorrenze regolari future.
  const regularFuture = regularDates(calendario, addDays(today, 1), addDays(today, 400));
  const horizon = addDays(today, HORIZON_DAYS);
  const existingEccezioni = await db.list('eccezioni_calendario');
  const hasException = (date, tipo) =>
    existingEccezioni.some((item) => item.calendario === calendario.id && item.data_originale === date && item.tipo === tipo);

  // Demo: se la ricorrenza quindicinale non cade nei prossimi 10 giorni,
  // aggiungiamo due aperture straordinarie (martedì e mercoledì) per poter provare il flusso.
  const demoDates = regularFuture.filter((date) => date <= horizon).slice(0, 2);
  if (demoDates.length < 2) {
    for (const date of nextWeekdayDates(today, [2, 3], 2)) {
      if (demoDates.includes(date) || date > horizon) continue;
      if (!hasException(date, 'straordinaria')) {
        const exception = await db.create('eccezioni_calendario', {
          calendario: calendario.id,
          data_originale: date,
          tipo: 'straordinaria',
          nuova_data: null,
          nuova_ora_inizio: '09:00',
          nuova_ora_fine: '10:30',
          note: 'Apertura straordinaria demo (seed)',
        });
        existingEccezioni.push(exception);
      }
      demoDates.push(date);
      if (demoDates.length === 2) break;
    }
  }

  // Una occorrenza regolare futura cancellata, fuori dalle date usate per le prenotazioni demo.
  const cancellataDate = regularFuture.find((date) => !demoDates.includes(date));
  if (cancellataDate && !hasException(cancellataDate, 'cancellata')) {
    await db.create('eccezioni_calendario', {
      calendario: calendario.id,
      data_originale: cancellataDate,
      tipo: 'cancellata',
      nuova_data: null,
      nuova_ora_inizio: null,
      nuova_ora_fine: null,
      note: 'Chiusura demo per festività (seed)',
    });
    console.log(`✓ eccezione cancellata: ${cancellataDate}`);
  }

  // ---------------------------------------------------------------- Eventi
  const existingEvents = await db.list('eventi_calendario');
  const demoEvents = [
    {
      titolo: 'Scarico camion',
      tipo: 'scarico_camion',
      data: addDays(today, 3),
      ora_inizio: '08:00',
      ora_fine: '10:00',
      colore: '',
      luogo: 'Magazzino del banco',
      descrizione: 'Scarico e sistemazione delle derrate.',
    },
    {
      titolo: 'Pulizia banco',
      tipo: 'pulizia_banco',
      data: addDays(today, 5),
      ora_inizio: '15:00',
      ora_fine: '17:00',
      colore: '',
      luogo: 'Sede del banco',
      descrizione: 'Pulizia dei locali e preparazione del turno.',
    },
  ];
  let eventiCreati = 0;
  for (const event of demoEvents) {
    if (existingEvents.some((item) => item.titolo === event.titolo && item.data === event.data)) continue;
    await db.create('eventi_calendario', { ...event, attivo: true });
    eventiCreati += 1;
  }
  console.log(`✓ eventi demo: ${eventiCreati} creati, ${demoEvents.length} totali attesi`);

  // ---------------------------------------------------------------- Prenotazioni
  if (demoDates.length >= 2) {
    const prenotazioni = [
      { date: demoDates[0], time: '09:00', codice: 'FAM-001', email: 'mario.rossi@example.org' },
      { date: demoDates[0], time: '09:00', codice: 'FAM-002', email: 'giulia.bianchi@example.org' },
      { date: demoDates[0], time: '09:03', codice: 'FAM-003', email: 'luca.verdi@example.org' },
      { date: demoDates[1], time: '09:00', codice: 'FAM-004', email: 'anna.esposito@example.org' },
      { date: demoDates[1], time: '09:03', codice: 'FAM-005', email: 'paolo.romano@example.org' },
      { date: demoDates[1], time: '09:06', codice: 'FAM-006', email: 'mario.rossi@example.org' },
    ];
    const existingPrenotazioni = await db.list('prenotazioni');
    let created = 0;
    for (const [index, booking] of prenotazioni.entries()) {
      const marker = `seed:demo:${index + 1}`;
      if (existingPrenotazioni.some((item) => String(item.note || '').includes(marker))) continue;
      await db.create('prenotazioni', {
        assistito: assistitoByCodice.get(booking.codice).id,
        volontario: volontarioByEmail.get(booking.email).id,
        data: booking.date,
        ora_inizio: booking.time,
        ora_fine: addMinutes(booking.time, 3),
        email_inserita: booking.email,
        stato: 'attiva',
        canale: 'link',
        note: marker,
        sostituisce: null,
      });
      created += 1;
    }
    console.log(`✓ prenotazioni demo: ${created} create, ${prenotazioni.length} totali attese`);
  } else {
    console.warn('! nessuna data utile per le prenotazioni demo');
  }

  // ---------------------------------------------------------------- Consegne
  const consegne = [
    { assistito: 'FAM-003', data: addDays(today, -10), esito: 'consegnato', motivo: null, note: 'seed:storica:1' },
    { assistito: 'FAM-004', data: addDays(today, -37), esito: 'consegnato', motivo: null, note: 'seed:storica:2' },
  ];
  const existingConsegne = await db.list('consegne');
  let consegneCreate = 0;
  for (const consegna of consegne) {
    if (existingConsegne.some((item) => item.note === consegna.note)) continue;
    await db.create('consegne', {
      prenotazione: null,
      assistito: assistitoByCodice.get(consegna.assistito).id,
      data: consegna.data,
      esito: consegna.esito,
      motivo: consegna.motivo,
      operatore: 'Seed Demo',
      note: consegna.note,
    });
    consegneCreate += 1;
  }
  console.log(`✓ consegne storiche: ${consegneCreate} create, ${consegne.length} totali attese`);

  console.log('\nSeed completato.');
  console.log(`Date demo prenotazioni: ${demoDates.join(', ')}`);
}

main().catch((error) => {
  console.error('\nSeed fallito:', error.message);
  if (error.data) console.error(JSON.stringify(error.data, null, 2));
  process.exit(1);
});
