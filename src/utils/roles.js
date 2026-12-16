/**
 * Matrice centrale di livelli, rotte e menu.
 *
 * Gerarchia applicativa: volontario < manager < admin.
 * Le funzioni sono pure e vengono usate da router, layout e store.
 */

export const LEVELS = Object.freeze(['volontario', 'manager', 'admin'])

// Il sync produzione -> development esiste solo nelle build non-production.
export const DEV_SYNC_ENABLED = import.meta.env.MODE !== 'production'

export const LEVEL_RANK = Object.freeze({
  volontario: 1,
  manager: 2,
  admin: 3
})

export const LEVEL_LABELS = Object.freeze({
  volontario: 'Volontario',
  manager: 'Manager',
  admin: 'Amministratore'
})

export const ROUTE_LEVELS = Object.freeze({
  dashboard: 'admin',
  assistiti: 'manager',
  calendar: 'admin',
  stats: 'admin',
  volunteers: 'manager',
  users: 'admin',
  sync: 'admin',
  settings: 'admin',
  distribution: 'manager',
  assignments: 'manager',
  security: 'volontario'
})

export const MENU_GROUP_LABELS = Object.freeze({
  operativita: 'Operatività',
  amministrazione: 'Amministrazione',
  sicurezza: 'Sicurezza'
})

export const MENU_ITEMS = Object.freeze([
  {
    name: 'dashboard',
    to: '/dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    level: 'admin',
    group: 'operativita'
  },
  {
    name: 'distribution',
    to: '/distribuzione',
    label: 'Distribuzione',
    icon: 'inventory_2',
    level: 'manager',
    group: 'operativita'
  },
  {
    name: 'prenotazioni',
    to: '/prenota',
    label: 'Prenotazioni',
    icon: 'event_available',
    level: 'manager',
    group: 'operativita'
  },
  {
    name: 'assistiti',
    to: '/assistiti',
    label: 'Assistiti',
    icon: 'groups',
    level: 'manager',
    group: 'operativita'
  },
  {
    name: 'volunteers',
    to: '/volontari',
    label: 'Volontari',
    icon: 'volunteer_activism',
    level: 'manager',
    group: 'operativita'
  },
  {
    name: 'assignments',
    to: '/assegnazioni',
    label: 'Assegnazioni',
    icon: 'link',
    level: 'manager',
    group: 'operativita'
  },
  {
    name: 'calendar',
    to: '/calendario',
    label: 'Calendario',
    icon: 'calendar_month',
    level: 'admin',
    group: 'amministrazione'
  },
  {
    name: 'stats',
    to: '/statistiche',
    label: 'Statistiche',
    icon: 'insights',
    level: 'admin',
    group: 'amministrazione'
  },
  {
    name: 'users',
    to: '/utenti',
    label: 'Utenti',
    icon: 'manage_accounts',
    level: 'admin',
    group: 'amministrazione'
  },
  {
    name: 'settings',
    to: '/impostazioni',
    label: 'Impostazioni',
    icon: 'settings',
    level: 'admin',
    group: 'amministrazione'
  },
  {
    name: 'sync',
    to: '/sync',
    label: 'Sync',
    icon: 'sync',
    level: 'admin',
    group: 'amministrazione',
    devOnly: true
  },
  {
    name: 'security',
    to: '/sicurezza',
    label: 'Sicurezza',
    icon: 'shield',
    level: 'volontario',
    group: 'sicurezza'
  }
])

export function normalizeLevel(value) {
  const level = String(value ?? '')
    .trim()
    .toLowerCase()
  return LEVELS.includes(level) ? level : null
}

export function levelRank(level) {
  const normalized = normalizeLevel(level)
  return normalized ? LEVEL_RANK[normalized] : 0
}

export function levelLabel(level) {
  return LEVEL_LABELS[normalizeLevel(level)] || ''
}

/**
 * Verifica se un livello soddisfa il livello minimo richiesto.
 * Un livello sconosciuto non soddisfa alcun requisito.
 */
export function canAccess(level, required) {
  const needed = normalizeLevel(required)
  if (!needed) return true
  const normalized = normalizeLevel(level)
  if (!normalized) return false
  return LEVEL_RANK[normalized] >= LEVEL_RANK[needed]
}

export function requiredLevelForRoute(routeName) {
  return ROUTE_LEVELS[routeName] || null
}

/**
 * Regola di visita lato client. Se il livello non è ancora noto ma la
 * sessione esiste, il router lascia passare: MainLayout corregge appena
 * `GET /staff/me` risponde.
 */
export function canVisitRoute(level, routeName) {
  const required = requiredLevelForRoute(routeName)
  if (!required) return true
  if (!normalizeLevel(level)) return true
  return canAccess(level, required)
}

export function isVolunteerLevel(level) {
  return normalizeLevel(level) === 'volontario'
}

/**
 * Il volontario usa il link pubblico. La pagina Sicurezza resta accessibile
 * via URL per gestire le passkey, ma non compare nel menu.
 */
export function isVolunteerBlocked(level, routeName) {
  return isVolunteerLevel(level) && routeName !== 'security'
}

/**
 * Voci di menu per il livello. Il volontario non vede alcun menu staff:
 * usa il link pubblico. La rotta Sicurezza resta raggiungibile via URL.
 */
export function menuItemsFor(level) {
  const normalized = normalizeLevel(level)
  if (!normalized || normalized === 'volontario') return []
  return MENU_ITEMS.filter(
    (item) => canAccess(normalized, item.level) && (!item.devOnly || DEV_SYNC_ENABLED)
  )
}

export function homeRouteFor(level) {
  const normalized = normalizeLevel(level)
  if (normalized === 'volontario') return '/prenota'
  if (normalized === 'manager') return '/distribuzione'
  return '/dashboard'
}
