<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader title="Assistiti" subtitle="Anagrafica, contatti e storico dei ritiri.">
        <template #actions>
          <q-btn
            outline
            no-caps
            color="primary"
            icon="refresh"
            label="Aggiorna"
            :loading="store.assistitiLoading"
            @click="store.loadAssistiti()"
          />
        </template>
      </PageHeader>

      <q-card class="banco-card q-pa-md q-mb-md">
        <div class="row q-col-gutter-md items-end">
          <div class="col-12 col-sm-7">
            <q-input
              v-model="search"
              outlined
              dense
              clearable
              label="Cerca codice, referente, indirizzo o telefono"
              aria-label="Cerca assistiti"
            >
              <template #prepend>
                <q-icon name="search" />
              </template>
            </q-input>
          </div>
          <div class="col-12 col-sm-5">
            <q-select
              v-model="statusFilter"
              :options="statusOptions"
              outlined
              dense
              emit-value
              map-options
              label="Stato"
            />
          </div>
        </div>
        <div class="text-caption text-muted q-mt-sm">
          {{ filteredAssistiti.length }} di {{ store.assistiti.length }} assistiti
        </div>
      </q-card>

      <q-banner v-if="store.assistitiError" class="banco-error-banner q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.assistitiError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="refresh"
            label="Riprova"
            @click="store.loadAssistiti()"
          />
        </div>
      </q-banner>

      <div v-if="store.assistitiLoading" class="q-gutter-sm">
        <q-card v-for="index in 4" :key="index" class="banco-card q-pa-md">
          <div class="row items-center q-gutter-md">
            <q-skeleton type="circle" size="44px" />
            <div class="col">
              <q-skeleton type="text" width="45%" />
              <q-skeleton type="text" width="70%" class="q-mt-sm" />
            </div>
          </div>
        </q-card>
      </div>

      <EmptyState
        v-else-if="!filteredAssistiti.length"
        :title="search || statusFilter ? 'Nessun assistito trovato' : 'Nessun assistito'"
        :description="
          search || statusFilter
            ? 'Modifica la ricerca o il filtro di stato.'
            : 'Non risultano assistiti registrati.'
        "
        icon="person_search"
      />

      <div v-else class="q-gutter-sm">
        <q-card
          v-for="assistito in filteredAssistiti"
          :key="assistito.id"
          class="banco-card assistito-card"
          tabindex="0"
          role="button"
          :aria-label="`Apri dettaglio di ${assistito.referente || assistito.codice || 'assistito'}`"
          @click="openAssistito(assistito)"
          @keydown.enter="openAssistito(assistito)"
          @keydown.space.prevent="openAssistito(assistito)"
        >
          <q-card-section class="row no-wrap q-gutter-md items-start">
            <div class="assistito-avatar flex flex-center" aria-hidden="true">
              <q-icon name="groups" size="24px" />
            </div>

            <div class="col" style="min-width: 0">
              <div class="row items-center q-gutter-sm">
                <span class="text-subtitle1 text-weight-bold text-ink">
                  {{ assistito.referente || 'Referente non disponibile' }}
                </span>
                <StatusBadge :status="assistito.stato" kind="assistito" />
              </div>

              <div class="text-caption text-muted q-mt-xs">
                <span v-if="assistito.codice">Codice {{ assistito.codice }}</span>
                <span v-if="assistito.codice && assistito.tipo"> · </span>
                <span v-if="assistito.tipo">{{ assistito.tipo }}</span>
              </div>

              <div v-if="assistito.indirizzo" class="text-body2 text-ink q-mt-xs">
                <q-icon name="place" size="16px" class="q-mr-xs" aria-hidden="true" />
                {{ assistito.indirizzo }}
              </div>

              <div class="row q-gutter-md q-mt-xs text-body2">
                <a
                  v-if="assistito.telefono"
                  :href="telHref(assistito.telefono)"
                  class="text-primary"
                  @click.stop
                  @keydown.stop
                >
                  <q-icon name="call" size="16px" class="q-mr-xs" aria-hidden="true" />
                  {{ assistito.telefono }}
                </a>
                <span v-if="assistito.ultimoRitiro" class="text-muted">
                  <q-icon name="history" size="16px" class="q-mr-xs" aria-hidden="true" />
                  Ultimo ritiro: {{ formatDate(assistito.ultimoRitiro) }}
                </span>
              </div>
            </div>

            <q-icon name="chevron_right" class="text-muted self-center" aria-hidden="true" />
          </q-card-section>
        </q-card>
      </div>
    </div>

    <AssistitoDetailDialog
      v-model="detailOpen"
      :assistito="store.detail.assistito"
      :prenotazioni="store.detail.prenotazioni"
      :consegne="store.detail.consegne"
      :loading="store.detail.loading"
      :error="store.detail.error"
      @retry="store.loadAssistitoHistory()"
    />
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import AssistitoDetailDialog from 'src/components/Staff/AssistitoDetailDialog.vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import StatusBadge from 'src/components/Staff/StatusBadge.vue'
import { useStaffStore } from 'src/stores/staff'
import { formatDate, telHref } from 'src/utils/format'

const store = useStaffStore()
const search = ref('')
const statusFilter = ref('')
const detailOpen = ref(false)

const statusOptions = [
  { label: 'Tutti gli stati', value: '' },
  { label: 'Attivo', value: 'attivo' },
  { label: 'Sospeso', value: 'sospeso' },
  { label: 'In valutazione', value: 'in_valutazione' },
  { label: 'Terminato', value: 'terminato' }
]

function normalizeStatus(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
}

const filteredAssistiti = computed(() => {
  const term = search.value.trim().toLowerCase()
  return store.assistiti.filter((assistito) => {
    const matchesStatus =
      !statusFilter.value || normalizeStatus(assistito.stato) === statusFilter.value
    if (!matchesStatus) return false
    if (!term) return true
    return [
      assistito.codice,
      assistito.referente,
      assistito.tipo,
      assistito.indirizzo,
      assistito.telefono,
      assistito.zona,
      assistito.stato
    ].some((value) => String(value || '').toLowerCase().includes(term))
  })
})

function openAssistito(assistito) {
  detailOpen.value = true
  store.openAssistito(assistito)
}

onMounted(() => {
  store.loadAssistiti()
})
</script>

<style scoped>
.assistito-card {
  cursor: pointer;
  transition: transform 120ms ease, box-shadow 120ms ease;
}

.assistito-card:hover {
  transform: translateY(-1px);
  box-shadow: 0 14px 32px var(--banco-shadow-lg);
}

.assistito-card:focus-visible {
  outline: 3px solid var(--banco-primary);
  outline-offset: 3px;
}

.assistito-avatar {
  width: 44px;
  height: 44px;
  flex: 0 0 44px;
  border-radius: 14px;
  background: var(--banco-primary-soft);
  color: var(--banco-primary);
}
</style>
