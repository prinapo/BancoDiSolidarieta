<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader title="Dashboard" :subtitle="welcomeText" />

      <q-banner v-if="store.overviewError" class="banco-error-banner q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.overviewError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="refresh"
            label="Riprova"
            @click="store.loadOverview()"
          />
        </div>
      </q-banner>

      <div class="row q-col-gutter-md q-mb-lg">
        <div v-for="card in cards" :key="card.label" class="col-12 col-sm-6 col-md-3">
          <StatCard v-bind="card" :loading="store.overviewLoading" />
        </div>
      </div>

      <q-card class="banco-card q-pa-md">
        <q-card-section class="q-pb-sm">
          <h2 class="text-subtitle1 text-primary text-weight-bold q-my-none">Link rapidi</h2>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <div class="row q-col-gutter-sm">
            <div v-for="link in quickLinks" :key="link.to" class="col-12 col-sm-6">
              <q-btn
                outline
                no-caps
                align="left"
                color="primary"
                class="full-width quick-link"
                :icon="link.icon"
                :label="link.label"
                :to="link.to"
              />
            </div>
          </div>
        </q-card-section>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import StatCard from 'src/components/Staff/StatCard.vue'
import { useAuthStore } from 'src/stores/auth'
import { useStaffStore } from 'src/stores/staff'
import { formatDate } from 'src/utils/format'

const auth = useAuthStore()
const store = useStaffStore()

const welcomeText = computed(
  () => `Ciao, ${auth.displayName}. Ecco la situazione della prossima distribuzione.`
)

const cards = computed(() => {
  const overview = store.overview || {}
  const next = overview.prossimoTurno
  return [
    {
      label: 'Assistiti attivi',
      value: overview.assistitiAttivi,
      icon: 'groups',
      color: 'teal',
      to: '/assistiti',
      caption: 'Anagrafica aggiornata'
    },
    {
      label: 'Prenotazioni oggi',
      value: overview.prenotazioniOggi,
      icon: 'event_available',
      color: 'indigo',
      to: '/distribuzione',
      caption: 'Ritiri prenotati'
    },
    {
      label: 'Prossimo turno',
      value: next?.date ? formatDate(next.date) : 'Nessuno',
      icon: 'calendar_month',
      color: 'blue',
      to: '/calendario',
      caption: next
        ? `${next.booked ?? '—'} prenotati su ${next.max ?? '—'}`
        : 'Nessun turno pianificato'
    },
    {
      label: 'Da ricontattare',
      value: overview.daRicontattare,
      icon: 'support_agent',
      color: 'deep-orange',
      to: '/assistiti',
      caption: 'Assistiti da ricontattare'
    }
  ]
})

const quickLinks = [
  { to: '/distribuzione', label: 'Check-in del turno', icon: 'inventory_2' },
  { to: '/assistiti', label: 'Cerca un assistito', icon: 'person_search' },
  { to: '/calendario', label: 'Aperture e link pubblico', icon: 'calendar_month' },
  { to: '/statistiche', label: 'Presenze e assenze', icon: 'insights' }
]

onMounted(() => {
  store.loadOverview()
})
</script>

<style scoped>
.quick-link {
  justify-content: flex-start;
  min-height: 48px;
  border-radius: 12px;
}
</style>
