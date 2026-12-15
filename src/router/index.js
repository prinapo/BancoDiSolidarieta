import { createRouter, createWebHistory } from 'vue-router'
import PublicBookingPage from 'src/pages/PublicBookingPage.vue'
import LoginPage from 'src/pages/LoginPage.vue'
import MainLayout from 'src/layouts/MainLayout.vue'
import DashboardPage from 'src/pages/DashboardPage.vue'
import DistributionPage from 'src/pages/DistributionPage.vue'
import AssistitiPage from 'src/pages/AssistitiPage.vue'
import CalendarPage from 'src/pages/CalendarPage.vue'
import StatsPage from 'src/pages/StatsPage.vue'
import SecurityPage from 'src/pages/SecurityPage.vue'
import SyncPage from 'src/pages/SyncPage.vue'
import ImpostazioniPage from 'src/pages/ImpostazioniPage.vue'
import ChangePasswordPage from 'src/pages/ChangePasswordPage.vue'
import VolontariPage from 'src/pages/VolontariPage.vue'
import UtentiPage from 'src/pages/UtentiPage.vue'
import AssegnazioniPage from 'src/pages/AssegnazioniPage.vue'
import {
  DEV_SYNC_ENABLED,
  ROUTE_LEVELS,
  canAccess,
  homeRouteFor,
  isVolunteerBlocked,
  normalizeLevel
} from 'src/utils/roles'

const LEVEL = ROUTE_LEVELS

const routes = [
  { path: '/', redirect: '/prenota' },
  { path: '/prenota', name: 'public-booking', component: PublicBookingPage },
  { path: '/login', name: 'login', component: LoginPage },
  {
    path: '/cambia-password',
    name: 'change-password',
    component: ChangePasswordPage,
    meta: { requiresAuth: true }
  },
  {
    path: '/',
    component: MainLayout,
    meta: { requiresAuth: true },
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: DashboardPage,
        meta: { level: LEVEL.dashboard }
      },
      {
        path: 'distribuzione',
        name: 'distribution',
        component: DistributionPage,
        meta: { level: LEVEL.distribution }
      },
      {
        path: 'assistiti',
        name: 'assistiti',
        component: AssistitiPage,
        meta: { level: LEVEL.assistiti }
      },
      {
        path: 'calendario',
        name: 'calendar',
        component: CalendarPage,
        meta: { level: LEVEL.calendar }
      },
      {
        path: 'statistiche',
        name: 'stats',
        component: StatsPage,
        meta: { level: LEVEL.stats }
      },
      {
        path: 'volontari',
        name: 'volunteers',
        component: VolontariPage,
        meta: { level: LEVEL.volunteers }
      },
      {
        path: 'assegnazioni',
        name: 'assignments',
        component: AssegnazioniPage,
        meta: { level: LEVEL.assignments }
      },
      {
        path: 'utenti',
        name: 'users',
        component: UtentiPage,
        meta: { level: LEVEL.users }
      },
      {
        path: 'impostazioni',
        name: 'settings',
        component: ImpostazioniPage,
        meta: { level: LEVEL.settings }
      },
      {
        path: 'sicurezza',
        name: 'security',
        component: SecurityPage,
        meta: { level: LEVEL.security }
      },
      ...(DEV_SYNC_ENABLED
        ? [
            {
              path: 'sync',
              name: 'sync',
              component: SyncPage,
              meta: { level: LEVEL.sync }
            }
          ]
        : [])
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/prenota' }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

function storedLevel() {
  return normalizeLevel(localStorage.getItem('banco_level'))
}

router.beforeEach((to) => {
  const token = localStorage.getItem('banco_access_token')
  const level = storedLevel()

  if (to.meta.requiresAuth && !token) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  const mustChange = localStorage.getItem('banco_must_change_password') === '1'

  if (to.name === 'login' && token) {
    return mustChange ? { name: 'change-password' } : { path: homeRouteFor(level) }
  }

  if (to.name === 'change-password') {
    return token ? true : { name: 'login' }
  }

  if (token && mustChange) {
    return { name: 'change-password' }
  }

  if (!token || !level) return true

  const required = normalizeLevel(to.meta.level)
  if (required && isVolunteerBlocked(level, to.name)) {
    return { name: 'public-booking' }
  }
  if (required && !canAccess(level, required)) {
    return { path: homeRouteFor(level) }
  }
  return true
})

export default router
