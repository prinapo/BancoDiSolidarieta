import { createRouter, createWebHistory } from 'vue-router'
import PublicBookingPage from 'src/pages/PublicBookingPage.vue'
import LoginPage from 'src/pages/LoginPage.vue'
import MainLayout from 'src/layouts/MainLayout.vue'
import DashboardPage from 'src/pages/DashboardPage.vue'
import DistributionPage from 'src/pages/DistributionPage.vue'
import AssistitiPage from 'src/pages/AssistitiPage.vue'
import CalendarPage from 'src/pages/CalendarPage.vue'
import StatsPage from 'src/pages/StatsPage.vue'

const routes = [
  { path: '/', redirect: '/prenota' },
  { path: '/prenota', name: 'public-booking', component: PublicBookingPage },
  { path: '/login', name: 'login', component: LoginPage },
  {
    path: '/',
    component: MainLayout,
    meta: { requiresAuth: true },
    children: [
      { path: 'dashboard', name: 'dashboard', component: DashboardPage },
      { path: 'distribuzione', name: 'distribution', component: DistributionPage },
      { path: 'assistiti', name: 'assistiti', component: AssistitiPage },
      { path: 'calendario', name: 'calendar', component: CalendarPage },
      { path: 'statistiche', name: 'stats', component: StatsPage }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/prenota' }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  const token = localStorage.getItem('banco_access_token')
  if (to.meta.requiresAuth && !token) return { name: 'login', query: { redirect: to.fullPath } }
  if (to.name === 'login' && token) return { name: 'dashboard' }
  return true
})

export default router
