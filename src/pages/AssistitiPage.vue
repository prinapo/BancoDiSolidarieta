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
            @click="reload"
          />
          <q-btn
            v-if="auth.isManager"
            unelevated
            no-caps
            color="primary"
            icon="group_add"
            label="Nuova famiglia"
            @click="openCreate"
          />
        </template>
      </PageHeader>

      <q-card class="banco-card q-pa-md q-mb-md">
        <div class="row q-col-gutter-md items-end">
          <div class="col-12 col-sm-6">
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
          <div class="col-12 col-sm-6">
            <div class="row items-center q-gutter-md">
              <q-toggle
                v-model="onlyActive"
                label="Solo attivi"
                color="primary"
                :aria-label="onlyActive ? 'Mostra solo assistiti attivi' : 'Mostra tutti gli assistiti'"
              />
              <q-select
                v-if="!onlyActive"
                v-model="statusFilter"
                :options="statusOptions"
                outlined
                dense
                emit-value
                map-options
                label="Stato"
                class="col"
              />
            </div>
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

      <div v-if="store.assistitiLoading" class="column q-gutter-sm">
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
        :title="emptyTitle"
        :description="emptyDescription"
        icon="person_search"
      />

      <div v-else class="column q-gutter-sm">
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
      can-edit
      @edit="openEdit"
      @retry="store.loadAssistitoHistory()"
    >
      <template #relations>
        <AssignmentsPanel
          v-if="store.detail.assistito?.id"
          class="q-mb-md"
          mode="family"
          :entity-id="store.detail.assistito.id"
          :assignments="adminStore.assignments"
          :options="volunteerOptions"
          :loading="adminStore.assignmentsLoading || adminStore.volunteersLoading"
          :saving="adminStore.savingAssignment"
          :error="adminStore.assignmentError"
          @add="addVolunteerToFamily"
          @remove="removeAssignment"
          @create="createVolunteerForFamily"
        />
      </template>
      <template #actions>
        <q-btn
          v-if="auth.isAdmin && store.detail.assistito?.id"
          flat
          no-caps
          color="negative"
          icon="delete_outline"
          label="Elimina famiglia"
          :disable="store.savingAssistito"
          @click="deleteCurrentAssistito"
        />
      </template>
    </AssistitoDetailDialog>

    <AssistitoEditDialog
      v-model="editOpen"
      :assistito="editTarget"
      :saving="store.savingAssistito"
      :error="store.assistitoError"
      @save="saveAssistito"
    />
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { Dialog, Notify } from 'quasar'
import { useRouter } from 'vue-router'
import AssistitoDetailDialog from 'src/components/Staff/AssistitoDetailDialog.vue'
import AssistitoEditDialog from 'src/components/Staff/AssistitoEditDialog.vue'
import AssignmentsPanel from 'src/components/Staff/AssignmentsPanel.vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import StatusBadge from 'src/components/Staff/StatusBadge.vue'
import { useAdminStore } from 'src/stores/admin'
import { useAuthStore } from 'src/stores/auth'
import { useStaffStore } from 'src/stores/staff'
import { filterAssistiti } from 'src/utils/assistiti'
import { formatDate, telHref } from 'src/utils/format'

const store = useStaffStore()
const adminStore = useAdminStore()
const auth = useAuthStore()
const router = useRouter()
const search = ref('')
const onlyActive = ref(true)
const statusFilter = ref('')
const detailOpen = ref(false)
const editOpen = ref(false)
const editTarget = ref(null)

const statusOptions = [
  { label: 'Tutti gli stati', value: '' },
  { label: 'Attivo', value: 'attivo' },
  { label: 'Sospeso', value: 'sospeso' },
  { label: 'In valutazione', value: 'in_valutazione' },
  { label: 'Terminato', value: 'terminato' }
]

const filteredAssistiti = computed(() =>
  filterAssistiti(store.assistiti, {
    search: search.value,
    onlyActive: onlyActive.value,
    status: statusFilter.value
  })
)

const hasFilters = computed(
  () => Boolean(search.value.trim()) || (!onlyActive.value && Boolean(statusFilter.value))
)

const emptyTitle = computed(() => {
  if (hasFilters.value) return 'Nessun assistito trovato'
  if (onlyActive.value) return 'Nessun assistito attivo'
  return 'Nessun assistito'
})

const emptyDescription = computed(() => {
  if (hasFilters.value) {
    return onlyActive.value
      ? 'Modifica la ricerca; il filtro “Solo attivi” è attivo.'
      : 'Modifica la ricerca o il filtro di stato.'
  }
  if (onlyActive.value) return 'Disattiva “Solo attivi” per vedere anche sospesi e terminati.'
  return 'Non risultano assistiti registrati.'
})

function openAssistito(assistito) {
  detailOpen.value = true
  store.openAssistito(assistito)
}

const volunteerOptions = computed(() =>
  (adminStore.volunteers || []).map((volunteer) => ({
    id: volunteer.id,
    label: volunteer.nome || volunteer.email || 'Volontario',
    meta: volunteer.email || ''
  }))
)

function openCreate() {
  editTarget.value = null
  store.clearAssistitoError()
  editOpen.value = true
}

function openEdit() {
  editTarget.value = store.detail.assistito
  store.clearAssistitoError()
  editOpen.value = true
}

async function saveAssistito(form) {
  store.clearAssistitoError()
  if (editTarget.value?.id) {
    const saved = await store.saveAssistito(editTarget.value.id, form)
    if (!saved) return
    editOpen.value = false
    Notify.create({ type: 'positive', message: 'Assistito aggiornato.' })
    return
  }
  const created = await store.createAssistito(form)
  if (!created) return
  editOpen.value = false
  Notify.create({ type: 'positive', message: 'Famiglia creata.' })
}

async function addVolunteerToFamily(volunteerId) {
  if (!store.detail.assistito?.id) return
  adminStore.clearAssignmentError()
  const created = await adminStore.addAssignment({
    volontarioId: volunteerId,
    assistitoId: store.detail.assistito.id
  })
  if (created) Notify.create({ type: 'positive', message: 'Volontario collegato.' })
}

async function removeAssignment(assignmentId) {
  adminStore.clearAssignmentError()
  const removed = await adminStore.removeAssignment(assignmentId)
  if (removed) Notify.create({ type: 'positive', message: 'Volontario scollegato.' })
}

function createVolunteerForFamily() {
  if (!store.detail.assistito?.id) return
  router.push({
    path: '/volontari',
    query: {
      nuovo: '1',
      assistito: store.detail.assistito.id,
      ritorno: '/assistiti'
    }
  })
}

function deleteCurrentAssistito() {
  const target = store.detail.assistito
  if (!target?.id) return
  Dialog.create({
    title: 'Eliminare la famiglia?',
    message: `${target.referente || target.codice || 'La famiglia'} verrà eliminata. L’operazione è possibile solo se non ci sono prenotazioni o consegne collegate e non si può annullare.`,
    cancel: true,
    persistent: true,
    ok: { label: 'Elimina', color: 'negative', unelevated: true }
  }).onOk(async () => {
    const ok = await store.deleteAssistito(target.id)
    if (!ok) {
      Notify.create({
        type: 'negative',
        message: store.assistitoError || 'Impossibile eliminare la famiglia.'
      })
      return
    }
    detailOpen.value = false
    Notify.create({ type: 'positive', message: 'Famiglia eliminata.' })
  })
}

async function reload() {
  await Promise.all([
    store.loadAssistiti(),
    adminStore.loadAssignments(),
    adminStore.loadVolunteers()
  ])
}

onMounted(async () => {
  await Promise.all([
    store.loadAssistiti(),
    adminStore.loadAssignments(),
    adminStore.loadVolunteers()
  ])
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
