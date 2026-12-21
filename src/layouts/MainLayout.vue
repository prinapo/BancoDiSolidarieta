<template>
  <q-layout view="lHh Lpr lFf">
    <q-header elevated class="bg-primary">
      <q-toolbar class="app-toolbar">
        <q-btn
          v-if="showMenu"
          flat
          dense
          round
          icon="menu"
          aria-label="Menu"
          @click="toggleDrawer"
        />
        <q-toolbar-title class="app-title">
          <span class="app-title__brand">{{ bankInfo.bankName }}</span>
          <span class="text-caption q-ml-sm text-primary-soft gt-sm app-title__version">
            v{{ appVersion }}
          </span>
        </q-toolbar-title>
        <q-badge
          v-if="auth.level"
          color="white"
          text-color="accent"
          class="q-mr-sm level-badge gt-xs"
          :label="levelLabel(auth.level)"
        />
        <q-btn flat round icon="logout" aria-label="Esci" @click="logout" />
      </q-toolbar>
    </q-header>

    <AppMenuDrawer v-if="showMenu" v-model="drawer" :groups="menuGroups" />

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from 'src/stores/auth'
import { useBankInfoStore } from 'src/stores/bankInfo'
import { APP_VERSION } from 'src/utils/version'
import AppMenuDrawer from 'src/components/Common/AppMenuDrawer.vue'
import { useAppMenu } from 'src/composables/useAppMenu'
import {
  canAccess,
  isVolunteerBlocked,
  levelLabel,
  normalizeLevel
} from 'src/utils/roles'

const { drawer, menuGroups, showMenu, toggleDrawer } = useAppMenu()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const bankInfo = useBankInfoStore()
const appVersion = APP_VERSION

async function logout() {
  await auth.logout()
  router.push('/login')
}

onMounted(async () => {
  bankInfo.load()
  // Rilegge sempre il livello: un cambio ruolo fatto da un altro admin deve
  // valere dopo un reload, non restare bloccato nella cache locale.
  if (auth.isAuthenticated) {
    try {
      await auth.fetchUser()
    } catch (error) {
      console.warn('[auth] profilo non aggiornato.', error)
    }
    await auth.loadLevel()
  }
  if (!auth.level) return

  if (auth.mustChangePassword) {
    router.replace('/cambia-password')
    return
  }

  const required = normalizeLevel(route.meta.level)
  if (required && isVolunteerBlocked(auth.level, route.name)) {
    router.replace('/prenota')
    return
  }
  if (required && !canAccess(auth.level, required)) {
    router.replace(auth.homeRoute)
  }
})
</script>

<style scoped>
.level-badge {
  font-size: 10px;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}
</style>
