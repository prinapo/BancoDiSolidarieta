import { describe, expect, it } from 'vitest'
import {
  LEVELS,
  canAccess,
  canVisitRoute,
  homeRouteFor,
  isVolunteerBlocked,
  isVolunteerLevel,
  levelLabel,
  levelRank,
  menuItemsFor,
  normalizeLevel,
  requiredLevelForRoute
} from 'src/utils/roles'

describe('normalizzazione dei livelli', () => {
  it('accetta solo i livelli previsti, senza spazi e maiuscole', () => {
    expect(LEVELS).toEqual(['volontario', 'manager', 'admin'])
    expect(normalizeLevel(' Admin ')).toBe('admin')
    expect(normalizeLevel('MANAGER')).toBe('manager')
    expect(normalizeLevel('volontario')).toBe('volontario')
    expect(normalizeLevel('superadmin')).toBeNull()
    expect(normalizeLevel(null)).toBeNull()
  })

  it('espone ranghi ed etichette per la UI', () => {
    expect(levelRank('volontario')).toBe(1)
    expect(levelRank('manager')).toBe(2)
    expect(levelRank('admin')).toBe(3)
    expect(levelRank('sconosciuto')).toBe(0)
    expect(levelLabel('admin')).toBe('Amministratore')
    expect(levelLabel(null)).toBe('')
  })
})

describe('matrice di accesso alle rotte', () => {
  it('assegna il livello minimo corretto alle rotte', () => {
    expect(requiredLevelForRoute('dashboard')).toBe('admin')
    expect(requiredLevelForRoute('volunteers')).toBe('manager')
    expect(requiredLevelForRoute('assistiti')).toBe('manager')
    expect(requiredLevelForRoute('settings')).toBe('admin')
    expect(requiredLevelForRoute('users')).toBe('admin')
    expect(requiredLevelForRoute('sync')).toBe('admin')
    expect(requiredLevelForRoute('distribution')).toBe('manager')
    expect(requiredLevelForRoute('assignments')).toBe('manager')
    expect(requiredLevelForRoute('security')).toBe('volontario')
    expect(requiredLevelForRoute('prenota')).toBeNull()
  })

  it('rispetta la gerarchia volontario < manager < admin', () => {
    expect(canAccess('admin', 'admin')).toBe(true)
    expect(canAccess('admin', 'manager')).toBe(true)
    expect(canAccess('manager', 'admin')).toBe(false)
    expect(canAccess('manager', 'manager')).toBe(true)
    expect(canAccess('volontario', 'manager')).toBe(false)
    expect(canAccess('volontario', 'volontario')).toBe(true)
    expect(canAccess(null, 'admin')).toBe(false)
  })

  it('lascia passare il livello non ancora caricato e corregge dopo', () => {
    expect(canVisitRoute(null, 'dashboard')).toBe(true)
    expect(canVisitRoute('volontario', 'dashboard')).toBe(false)
    expect(canVisitRoute('volontario', 'security')).toBe(true)
    expect(canVisitRoute('manager', 'distribution')).toBe(true)
    expect(canVisitRoute('manager', 'dashboard')).toBe(false)
    expect(canVisitRoute('admin', 'users')).toBe(true)
  })

  it('manda ogni livello alla propria home', () => {
    expect(homeRouteFor('volontario')).toBe('/prenota')
    expect(homeRouteFor('manager')).toBe('/distribuzione')
    expect(homeRouteFor('admin')).toBe('/dashboard')
    expect(homeRouteFor(null)).toBe('/dashboard')
  })
})

describe('visibilità del menu', () => {
  it('non mostra menu al volontario', () => {
    expect(menuItemsFor('volontario')).toEqual([])
    expect(isVolunteerLevel('volontario')).toBe(true)
    expect(menuItemsFor(null)).toEqual([])
  })

  it('blocca le rotte staff al volontario tranne Sicurezza', () => {
    expect(isVolunteerBlocked('volontario', 'dashboard')).toBe(true)
    expect(isVolunteerBlocked('volontario', 'security')).toBe(false)
    expect(isVolunteerBlocked('manager', 'dashboard')).toBe(false)
    expect(isVolunteerBlocked(null, 'dashboard')).toBe(false)
  })

  it('mostra al manager solo le voci operative', () => {
    const labels = menuItemsFor('manager').map((item) => item.label)
    expect(labels).toEqual([
      'Distribuzione',
      'Prenotazioni',
      'Assistiti',
      'Volontari',
      'Assegnazioni',
      'Sicurezza'
    ])
    expect(labels).not.toContain('Dashboard')
    expect(labels).toContain('Assistiti')
    expect(labels).toContain('Volontari')
    expect(labels).toContain('Prenotazioni')
    expect(labels).not.toContain('Utenti')
    expect(labels).not.toContain('Impostazioni')
  })

  it('mostra all’admin tutte le voci, comprese le nuove pagine', () => {
    const labels = menuItemsFor('admin').map((item) => item.label)
    expect(labels).toContain('Dashboard')
    expect(labels).toContain('Assistiti')
    expect(labels).toContain('Calendario')
    expect(labels).toContain('Statistiche')
    expect(labels).toContain('Volontari')
    expect(labels).toContain('Assegnazioni')
    expect(labels).toContain('Utenti')
    expect(labels).toContain('Impostazioni')
    expect(labels).toContain('Sync')
    expect(labels).toContain('Sicurezza')
  })
})
