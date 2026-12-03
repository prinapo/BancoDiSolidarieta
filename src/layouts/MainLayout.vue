<template>
  <q-layout view="lHh Lpr lFf">
    <q-header elevated class="bg-teal-9">
      <q-toolbar>
        <q-btn flat dense round icon="menu" aria-label="Menu" @click="drawer = !drawer" />
        <q-toolbar-title>
          BancoDiSolidarieta
          <span class="text-caption q-ml-sm text-teal-2">prototipo</span>
        </q-toolbar-title>
        <q-btn flat round icon="logout" aria-label="Esci" @click="logout" />
      </q-toolbar>
    </q-header>

    <q-drawer v-model="drawer" show-if-above bordered :width="260">
      <q-list padding>
        <q-item v-for="item in menu" :key="item.to" clickable :to="item.to" exact>
          <q-item-section avatar>
            <q-icon :name="item.icon" />
          </q-item-section>
          <q-item-section>{{ item.label }}</q-item-section>
        </q-item>
      </q-list>
    </q-drawer>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from 'src/stores/auth'

const drawer = ref(false)
const router = useRouter()
const auth = useAuthStore()

const menu = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/distribuzione', label: 'Distribuzione', icon: 'inventory_2' },
  { to: '/assistiti', label: 'Assistiti', icon: 'groups' },
  { to: '/calendario', label: 'Calendario', icon: 'calendar_month' },
  { to: '/statistiche', label: 'Statistiche', icon: 'insights' }
]

function logout() {
  auth.logout()
  router.push('/login')
}
</script>
