<template>
  <q-layout view="lHh Lpr lFf">
    <q-header elevated class="bg-primary">
      <q-toolbar class="app-toolbar">
        <q-btn
          v-if="!auth.isVolunteer"
          flat
          dense
          round
          icon="menu"
          aria-label="Menu"
          @click="drawer = !drawer"
        />
        <q-toolbar-title class="app-title">
          <span class="app-title__brand">Banco di Solidarietà</span>
          <span class="text-caption q-ml-sm gt-sm app-title__version">
            v{{ appVersion }}
          </span>
        </q-toolbar-title>
        <q-badge
          v-if="auth.level"
          class="q-mr-sm level-badge bg-accent-soft text-accent gt-xs"
          :label="levelLabel(auth.level)"
        />
        <q-btn flat round icon="logout" aria-label="Esci" @click="logout" />
      </q-toolbar>
    </q-header>

    <q-drawer
      v-if="!auth.isVolunteer"
      v-model="drawer"
      show-if-above
      bordered
      :width="260"
    >
      <template v-for="(group, index) in menuGroups" :key="group.key">
        <q-separator v-if="index > 0" spaced />
        <div
          v-if="group.label"
          class="menu-group-label q-px-md q-pt-sm q-pb-xs text-caption text-muted"
        >
          {{ group.label }}
        </div>
        <q-list padding>
          <q-item v-for="item in group.items" :key="item.to" clickable :to="item.to" exact>
            <q-item-section avatar>
              <q-icon :name="item.icon" />
            </q-item-section>
            <q-item-section>{{ item.label }}</q-item-section>
          </q-item>
        </q-list>
      </template>
    </q-drawer>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from 'src/stores/auth'
import { APP_VERSION } from 'src/utils/version'
import {
  MENU_GROUP_LABELS,
  canAccess,
  isVolunteerBlocked,
  levelLabel,
  menuItemsFor,
  normalizeLevel
} from 'src/utils/roles'

const drawer = ref(false)
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const appVersion = APP_VERSION

const menu = computed(() => menuItemsFor(auth.level))
const menuGroups = computed(() => {
  const groups = []
  for (const item of menu.value) {
    const key = item.group || 'altro'
    const last = groups[groups.length - 1]
    if (last && last.key === key) {
      last.items.push(item)
    } else {
      groups.push({ key, label: MENU_GROUP_LABELS[key] || '', items: [item] })
    }
  }
  return groups
})

async function logout() {
  await auth.logout()
  router.push('/login')
}

onMounted(async () => {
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
.app-toolbar {
  min-height: 48px;
  padding: 0 4px;
}

.app-toolbar,
:deep(.q-header) {
  color: var(--banco-on-primary);
}

.app-toolbar .app-title {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.app-title__version {
  color: var(--banco-on-primary);
  font-weight: 400;
  opacity: 0.85;
}

.level-badge {
  font-size: 10px;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.menu-group-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

@media (min-width: 600px) {
  .app-toolbar .app-title {
    font-size: 19px;
  }
}
</style>
