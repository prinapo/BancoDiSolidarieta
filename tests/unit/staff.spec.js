import { describe, expect, it } from 'vitest'
import {
  buildAperturaPayload,
  buildEccezionePayload,
  buildRRule,
  buildUserPayload,
  buildVolunteerPayload,
  normalizeAssistiti,
  normalizeAssistitoHistory,
  normalizeAssignments,
  distributionAssistitiRows,
  distributionCountsFromRows,
  distributionRows,
  groupDistributionRowsByTime,
  normalizeBooking,
  normalizeCalendar,
  normalizeDistribution,
  normalizeOverview,
  normalizeStats,
  normalizeUsers,
  normalizeVolunteers,
  parseRRule,
  statusInfo
} from 'src/utils/staff'

describe('gestione ricorrenze', () => {
  it('costruisce una RRULE settimanale ordinata', () => {
    expect(buildRRule(['TH', 'TU'], 2)).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH')
    expect(buildRRule([], 1)).toBe('')
  })

  it('legge giorni e intervallo da una RRULE', () => {
    const parsed = parseRRule('FREQ=WEEKLY;INTERVAL=3;BYDAY=MO,WE')
    expect(parsed.days).toEqual(['MO', 'WE'])
    expect(parsed.interval).toBe(3)
  })
})

describe('normalizzazione dati staff', () => {
  it('mantiene le famiglie del gruppo nella distribuzione', () => {
    const data = normalizeDistribution({
      date: '2026-12-08',
      bookings: [
        {
          id: 'b1',
          ora_inizio: '09:00',
          stato: 'attiva',
          assistito: { id: 'a1', codice: 'FAM-001', nome_referente: 'Rossi' },
          famiglie: [
            { id: 'a1', codice: 'FAM-001', nome_referente: 'Rossi' },
            { id: 'a2', codice: 'FAM-002', nome_referente: 'Bianchi' }
          ]
        }
      ]
    })
    expect(data.bookings[0].famiglie).toHaveLength(2)
    expect(data.bookings[0].famiglie[1].referente).toBe('Bianchi')
  })

  it('crea una riga per famiglia con esito indipendente e contatori per famiglia', () => {
    const data = normalizeDistribution({
      date: '2026-12-15',
      bookings: [
        {
          id: 'b1',
          ora_inizio: '19:21',
          stato: 'attiva',
          volontario: { id: 'v1', nome: 'Stefano', cognome: 'Vayno' },
          assistito: { id: 'a1', codice: '96651', nome_referente: 'Baldin Sabina' },
          famiglie: [
            {
              id: 'a1',
              codice: '96651',
              nome_referente: 'Baldin Sabina',
              consegna: { id: 'c1', esito: 'consegnato', ritirato_da: 'Stefano' }
            },
            {
              id: 'a2',
              codice: '250530',
              nome_referente: 'Petrillo Maria',
              consegna: null
            }
          ]
        }
      ]
    })
    const rows = distributionRows(data.bookings)
    expect(rows).toHaveLength(2)
    expect(rows[0].famiglia.referente).toBe('Baldin Sabina')
    expect(rows[0].outcome).toBe('consegnato')
    expect(rows[0].consegna.ritirato_da).toBe('Stefano')
    expect(rows[1].famiglia.referente).toBe('Petrillo Maria')
    expect(rows[1].outcome).toBe('')
    expect(distributionCountsFromRows(rows)).toEqual({
      total: 2,
      consegnati: 1,
      nonVenuti: 0
    })
  })

  it('raggruppa le righe per orario', () => {
    const rows = distributionRows([
      {
        id: 'b1',
        time: '19:21',
        stato: 'attiva',
        famiglie: [
          { id: 'a1', codice: '1', nome_referente: 'Famiglia Uno' },
          { id: 'a2', codice: '2', nome_referente: 'Famiglia Due' }
        ]
      },
      {
        id: 'b2',
        time: '20:00',
        stato: 'attiva',
        assistito: { id: 'a3', codice: '3', nome_referente: 'Famiglia Tre' },
        famiglie: []
      }
    ])
    const groups = groupDistributionRowsByTime(rows)
    expect(groups).toHaveLength(2)
    expect(groups[0].time).toBe('19:21')
    expect(groups[0].rows).toHaveLength(2)
    expect(groups[1].time).toBe('20:00')
    expect(groups[1].rows).toHaveLength(1)
  })

  it('costruisce righe assistiti con volontari, duplicati e senza prenotazione', () => {
    const distribution = normalizeDistribution({
      date: '2026-12-17',
      global: { assistiti_attivi: 3, ritirati_ciclo: 1, senza_notizie: 2 },
      assistiti: [
        {
          id: 'a1',
          codice: '96651',
          nome_referente: 'Baldin Sabina',
          volontari: [{ id: 'v1', nome: 'Stefano Vayno', email: 'stefano@example.org' }],
          prenotazione: {
            id: 'b1',
            ora_inizio: '19:21',
            stato: 'attiva',
            volontario: { id: 'v1', nome: 'Stefano Vayno' }
          },
          duplicati: [
            { id: 'b2', ora_inizio: '19:40', stato: 'attiva', volontario: { nome: 'Mario Rossi' } }
          ],
          ciclo: { esito: 'consegnato', mancante: false }
        },
        {
          id: 'a2',
          codice: '250530',
          nome_referente: 'Petrillo Maria',
          volontari: [],
          prenotazione: null,
          ciclo: { esito: null, mancante: true }
        }
      ],
      bookings: [
        {
          id: 'b1',
          ora_inizio: '19:21',
          stato: 'attiva',
          assistito: { id: 'a1', codice: '96651', nome_referente: 'Baldin Sabina' }
        },
        {
          id: 'b3',
          ora_inizio: '20:00',
          stato: 'da_associare',
          assistito: null
        }
      ]
    })
    const rows = distributionAssistitiRows(distribution)
    expect(rows).toHaveLength(3)
    const booked = rows.find((row) => row.assistito?.id === 'a1')
    expect(booked.volontari[0].nome).toBe('Stefano Vayno')
    expect(booked.duplicati[0].time).toBe('19:40')
    expect(booked.ciclo.esito).toBe('consegnato')
    expect(booked.fullBooking.id).toBe('b1')
    const missing = rows.find((row) => row.assistito?.id === 'a2')
    expect(missing.hasBooking).toBe(false)
    expect(missing.booking).toBeNull()
    const unassociated = rows.find((row) => row.type === 'unassociated')
    expect(unassociated.hasFamily).toBe(false)
    expect(distributionCountsFromRows(rows)).toEqual({
      total: 2,
      consegnati: 0,
      nonVenuti: 0
    })
  })

  it('usa le prenotazioni come fallback se il backend non espone gli assistiti', () => {
    const distribution = normalizeDistribution({
      date: '2026-12-17',
      bookings: [
        {
          id: 'b1',
          time: '09:00',
          stato: 'attiva',
          assistito: { id: 'a1', codice: 'FAM-001', nome_referente: 'Famiglia Rossi' },
          famiglie: [{ id: 'a1', codice: 'FAM-001', nome_referente: 'Famiglia Rossi' }]
        }
      ]
    })
    expect(distribution.hasAssistiti).toBe(false)
    expect(distribution.hasGlobal).toBe(false)
    const rows = distributionAssistitiRows(distribution)
    expect(rows).toHaveLength(1)
    expect(rows[0].type).toBe('assistito')
    expect(rows[0].famiglia.referente).toBe('Famiglia Rossi')
    expect(rows[0].fullBooking.id).toBe('b1')
    expect(rows[0].ciclo.mancante).toBe(true)
  })

  it('normalizza ciclo e statistiche globali della distribuzione', () => {
    const data = normalizeDistribution({
      date: '2026-12-16',
      cycle: { dates: ['2026-12-16', '2026-12-17'] },
      global: {
        assistiti_attivi: 50,
        ritirati_ciclo: 40,
        non_ritira_ciclo: 5,
        senza_notizie: 5
      },
      bookings: []
    })
    expect(data.cycleDates).toEqual(['2026-12-16', '2026-12-17'])
    expect(data.global).toEqual({
      assistitiAttivi: 50,
      ritiratiCiclo: 40,
      nonRitiraCiclo: 5,
      senzaNotizie: 5
    })
  })

  it('conta non venuti e righe senza famiglia', () => {
    const rows = distributionRows([
      {
        id: 'b2',
        stato: 'da_associare',
        assistito: null,
        famiglie: [],
        statusInfo: statusInfo('booking', 'da_associare')
      },
      {
        id: 'b3',
        stato: 'attiva',
        assistito: { id: 'a3', codice: '1', nome_referente: 'Famiglia Uno' },
        famiglie: [
          {
            id: 'a3',
            codice: '1',
            nome_referente: 'Famiglia Uno',
            consegna: { id: 'c2', esito: 'non_venuto' }
          }
        ]
      }
    ])
    expect(rows).toHaveLength(2)
    expect(rows[0].hasFamily).toBe(false)
    expect(distributionCountsFromRows(rows)).toEqual({
      total: 2,
      consegnati: 0,
      nonVenuti: 1
    })
  })

  it('compone nome e cognome del volontario nella distribuzione', () => {
    const data = normalizeDistribution({
      date: '2026-12-15',
      bookings: [
        {
          id: 'b1',
          ora_inizio: '09:00',
          stato: 'attiva',
          assistito: { id: 'a1', codice: 'FAM-001', nome_referente: 'Famiglia Rossi' },
          volontario: {
            id: 'v1',
            email: 'mario.rossi@example.org',
            nome: 'Mario',
            cognome: 'Rossi',
            nome_completo: 'Mario Rossi'
          }
        },
        {
          id: 'b2',
          ora_inizio: '09:03',
          stato: 'attiva',
          assistito: { id: 'a2', codice: 'FAM-002', nome_referente: 'Famiglia Bianchi' },
          volontario: { id: 'v2', email: 'anna@example.org', nome: 'Anna Bianchi' }
        }
      ]
    })
    expect(data.bookings[0].volontario.nome).toBe('Mario Rossi')
    expect(data.bookings[0].volontario.nomeCompleto).toBe('Mario Rossi')
    expect(data.bookings[0].volontario.cognome).toBe('Rossi')
    expect(data.bookings[1].volontario.nome).toBe('Anna Bianchi')
  })

  it('normalizza la panoramica anche se racchiusa in data', () => {
    const overview = normalizeOverview({
      data: {
        assistiti_attivi: 12,
        prenotazioni_oggi: 8,
        prossimo_turno: { date: '2026-12-09', booked: 8, max: 54 },
        da_ricontattare: 2
      }
    })
    expect(overview.assistitiAttivi).toBe(12)
    expect(overview.prossimoTurno).toEqual({ date: '2026-12-09', booked: 8, max: 54 })
  })

  it('normalizza le prenotazioni della distribuzione', () => {
    const distribution = normalizeDistribution({
      date: '2026-12-09',
      bookings: [
        {
          id: 'b1',
          time: '09:00',
          assistito: { id: 'a1', codice: 'FAM-001', nome_referente: 'Famiglia Rossi' },
          volontario: { email: 'mario@example.org' },
          stato: 'attiva'
        },
        {
          id: 'b2',
          slot_inizio: '2026-12-09T09:05:00',
          assistito: { id: 'a2', codice: 'FAM-002' },
          esito: 'consegnato'
        }
      ]
    })

    expect(distribution.bookings[0].outcome).toBe('attesa')
    expect(distribution.bookings[1].time).toBe('09:05')
    expect(distribution.bookings[1].outcome).toBe('consegnato')
  })

  it('normalizza assistiti e calendario', () => {
    const assistiti = normalizeAssistiti({
      assistiti: [{ id: 'a1', codice_esterno: 'FAM-001', denominazione: 'Famiglia Rossi' }]
    })
    expect(assistiti[0].codice).toBe('FAM-001')
    expect(assistiti[0].referente).toBe('Famiglia Rossi')

    const calendar = normalizeCalendar({
      aperture: [
        {
          id: 'c1',
          nome: 'Apertura',
          rrule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH',
          ora_inizio: '09:00',
          ora_fine: '12:30',
          duration_min: 5,
          max_per_slot: 3
        }
      ],
      eccezioni: [
        { id: 'e1', calendario: 'c1', occurrence_date: '2026-12-10', tipo: 'cancellata' }
      ]
    })
    expect(calendar.aperture[0].days).toEqual(['TU', 'TH'])
    expect(calendar.aperture[0].interval).toBe(2)
    expect(calendar.eccezioni[0].tipo).toBe('cancellata')
  })

  it('calcola i contatori delle statistiche e le percentuali', () => {
    const stats = normalizeStats({
      assistiti: { attivi: 8, sospesi: 2, terminati: 10 },
      consegnati: 15,
      non_venuti: 5
    })
    expect(stats.assistiti.total).toBe(20)
    expect(stats.assistiti.items.find((item) => item.label === 'Attivi').percent).toBe(40)
    expect(stats.esiti.total).toBe(20)
    expect(stats.esiti.items.find((item) => item.label === 'Consegnati').percent).toBe(75)
  })

  it('mappa gli stati in etichette italiane', () => {
    expect(statusInfo('assistito', 'attivo').label).toBe('Attivo')
    expect(statusInfo('booking', 'non_venuto').outcome).toBe('non_venuto')
    expect(statusInfo('volontario', 'da_verificare').label).toBe('Da verificare')
    expect(statusInfo('volontario', 'sospeso').color).toBe('negative')
  })
})

describe('payload per Directus', () => {
  it('costruisce il payload di una regola di apertura', () => {
    const payload = buildAperturaPayload({
      nome: 'Apertura',
      days: ['TU', 'TH'],
      interval: 2,
      validFrom: '2026-12-01',
      validTo: '',
      oraInizio: '09:00',
      oraFine: '12:30',
      slot: 3,
      maxPerSlot: 3
    })
    expect(payload.giorni_settimana).toBe('2,4')
    expect(payload.intervallo_settimane).toBe(2)
    expect(payload.data_inizio).toBe('2026-12-01')
    expect(payload.data_fine).toBeNull()
    expect(payload.slot_minuti).toBe(3)
  })

  it('costruisce il payload di una eccezione spostata', () => {
    const payload = buildEccezionePayload({
      aperturaId: 'c1',
      date: '2026-12-10',
      tipo: 'spostata',
      newStart: '10:00',
      newEnd: '11:00',
      note: 'Spostata per festività'
    })
    expect(payload.calendario).toBe('c1')
    expect(payload.data_originale).toBe('2026-12-10')
    expect(payload.nuova_ora_inizio).toBe('10:00')
    expect(payload.nuova_ora_fine).toBe('11:00')
  })
})

describe('ordinamento assistiti', () => {
  it('ordina per cognome/referente in italiano', () => {
    const normalized = normalizeAssistiti({
      assistiti: [
        { codice: '3', nome_referente: 'Verdi Anna', stato: 'attivo' },
        { codice: '1', nome_referente: 'Bianchi Luca', stato: 'attivo' },
        { codice: '2', nome_referente: "D'Angelo Maria", stato: 'attivo' }
      ]
    })
    expect(normalized.map((item) => item.referente)).toEqual([
      'Bianchi Luca',
      "D'Angelo Maria",
      'Verdi Anna'
    ])
  })
})


describe('normalizeBooking consegna senza prenotazione', () => {
  it('riconosce il walk-in dal flag del backend', () => {
    const booking = normalizeBooking({
      id: 'b1',
      time: '09:00',
      stato: 'ritirata',
      consegna: { esito: 'consegnato' },
      walkin: true
    })
    expect(booking.walkin).toBe(true)
  })

  it('riconosce il walk-in dal marcatore email', () => {
    const booking = normalizeBooking({
      id: 'b2',
      stato: 'ritirata',
      email_inserita: 'walk-in'
    })
    expect(booking.walkin).toBe(true)
  })

  it('non marca come walk-in una prenotazione normale', () => {
    const booking = normalizeBooking({
      id: 'b3',
      stato: 'attiva',
      email_inserita: 'mario@example.org'
    })
    expect(booking.walkin).toBe(false)
  })
})

describe('normalizzazione volontari, assegnazioni e utenti', () => {
  it('normalizza i volontari e mantiene l’email opzionale', () => {
    const volunteers = normalizeVolunteers({
      volunteers: [
        {
          id: 'v1',
          nome: 'Mario Rossi',
          email: 'mario@example.org',
          telefono: '3331234567',
          stato: 'attivo',
          note: 'Magazzino',
          user_id: 'u1',
          user: { id: 'u1', email: 'mario@example.org' }
        },
        {
          id: 'v2',
          nome: 'Anna Bianchi',
          email: null,
          stato: 'da_verificare'
        }
      ]
    })
    expect(volunteers).toHaveLength(2)
    const mario = volunteers.find((volunteer) => volunteer.id === 'v1')
    const anna = volunteers.find((volunteer) => volunteer.id === 'v2')
    expect(mario.user.email).toBe('mario@example.org')
    expect(anna.email).toBe('')
    expect(anna.user).toBeNull()
    expect(mario.firstName).toBe('Mario')
    expect(mario.cognome).toBe('Rossi')
    expect(mario.nome).toBe('Mario Rossi')
  })

  it('normalizza nome e cognome separati e costruisce il payload', () => {
    const [volunteer] = normalizeVolunteers({
      volunteers: [{ id: 'v3', nome: 'Lucia', cognome: 'Albertini', email: null }]
    })
    expect(volunteer.firstName).toBe('Lucia')
    expect(volunteer.cognome).toBe('Albertini')
    expect(volunteer.nome).toBe('Lucia Albertini')

    expect(
      buildVolunteerPayload({ nome: 'Lucia', cognome: 'Albertini', email: '' })
    ).toMatchObject({ nome: 'Lucia', cognome: 'Albertini', email: null })
  })

  it('normalizza assegnazioni con famiglia e volontario', () => {
    const assignments = normalizeAssignments({
      assignments: [
        {
          id: 'as1',
          volontario: { id: 'v1', nome: 'Mario Rossi', email: 'mario@example.org' },
          assistito: { id: 'a1', codice: 'FAM-001', nome_referente: 'Famiglia Rossi' }
        }
      ]
    })
    expect(assignments[0].volontario.nome).toBe('Mario Rossi')
    expect(assignments[0].assistito.codice).toBe('FAM-001')
    expect(assignments[0].assistito.referente).toBe('Famiglia Rossi')
  })

  it('normalizza utenti e livello', () => {
    const users = normalizeUsers({
      users: [
        {
          id: 'u1',
          email: 'staff@example.org',
          first_name: 'Anna',
          last_name: 'Rossi',
          level: 'manager',
          role_name: 'Manager',
          status: 'active',
          directus_admin: false,
          last_directus_admin: false,
          volontario: { id: 'v1', nome: 'Anna Rossi', email: 'staff@example.org' }
        }
      ]
    })
    expect(users[0].name).toBe('Anna Rossi')
    expect(users[0].level).toBe('manager')
    expect(users[0].volontario.id).toBe('v1')
    expect(users[0].directusAdmin).toBe(false)
    expect(users[0].lastDirectusAdmin).toBe(false)

    const [admin] = normalizeUsers({
      users: [
        {
          id: 'u2',
          email: 'admin@example.org',
          level: 'admin',
          role_name: 'Administrator',
          directus_admin: true,
          last_directus_admin: true
        }
      ]
    })
    expect(admin.directusAdmin).toBe(true)
    expect(admin.lastDirectusAdmin).toBe(true)
  })

  it('unisce prenotazioni e consegne dello storico assistito', () => {
    const history = normalizeAssistitoHistory({
      prenotazioni: [
        { id: 'p1', data: '2026-12-10', ora_inizio: '09:00', ora_fine: '09:03', stato: 'attiva' }
      ],
      consegne: [
        {
          id: 'c1',
          data: '2026-12-05',
          esito: 'consegnato',
          ritirato_da: 'Figlio',
          delegato: true
        }
      ]
    })
    expect(history.prenotazioni[0].time).toBe('09:00')
    expect(history.prenotazioni[0].fine).toBe('09:03')
    expect(history.consegne[0].ritiratoDa).toBe('Figlio')
    expect(history.consegne[0].delegato).toBe(true)
  })
})

describe('payload volontari e utenti', () => {
  it('costruisce il payload del volontario con email facoltativa', () => {
    const payload = buildVolunteerPayload({
      nome: '  Mario Rossi ',
      email: ' MARIO@EXAMPLE.ORG ',
      telefono: '333 123',
      stato: 'sospeso',
      note: ''
    })
    expect(payload.nome).toBe('Mario Rossi')
    expect(payload.email).toBe('mario@example.org')
    expect(payload.telefono).toBe('333 123')
    expect(payload.stato).toBe('sospeso')
    expect(payload.note).toBeNull()

    const senzaEmail = buildVolunteerPayload({ nome: 'Anna' })
    expect(senzaEmail.email).toBeNull()
    expect(senzaEmail.stato).toBe('attivo')
  })

  it('costruisce il payload utente con solo i campi presenti', () => {
    const payload = buildUserPayload({
      email: ' Nuovo@Example.org ',
      firstName: 'Luca',
      password: 'temporanea',
      level: 'admin',
      volontarioId: 'v1'
    })
    expect(payload.email).toBe('nuovo@example.org')
    expect(payload.first_name).toBe('Luca')
    expect(payload.password).toBe('temporanea')
    expect(payload.level).toBe('admin')
    expect(payload.volontario_id).toBe('v1')
    expect(payload).not.toHaveProperty('last_name')
  })
})
