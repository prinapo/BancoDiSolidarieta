<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader
        title="Assegnazioni"
        subtitle="Collega famiglie e volontari per le consegne."
      >
        <template #actions>
          <q-btn
            flat
            round
            dense
            icon="refresh"
            aria-label="Aggiorna assegnazioni"
            :loading="adminStore.assignmentsLoading"
            @click="refresh"
          >
            <q-tooltip>Aggiorna</q-tooltip>
          </q-btn>
          <q-btn
            v-if="!isBookingMode"
            unelevated
            no-caps
            color="primary"
            :icon="formOpen ? 'close' : 'add_link'"
            :label="formOpen ? 'Chiudi' : 'Nuova assegnazione'"
            @click="toggleForm"
          />
        </template>
      </PageHeader>

      <q-banner
        v-if="isBookingMode"
        class="bg-primary-soft text-primary-strong q-mb-md"
        rounded
      >
        <template #avatar>
          <q-icon name="link" aria-hidden="true" />
        </template>
        <div class="text-body2 text-weight-medium">
          Associazione per una prenotazione in distribuzione
          <span v-if="preselectedVolunteerLabel"> · {{ preselectedVolunteerLabel }}</span>
        </div>
        <div class="text-caption">
          Scegli una o più famiglie e conferma: tornerai alla distribuzione con i dati aggiornati.
        </div>
      </q-banner>

      <q-card v-if="isBookingMode || formOpen" class="banco-card q-pa-md q-mb-md">
        <div class="text-subtitle1 text-primary text-weight-bold q-mb-sm">
          Nuova assegnazione
        </div>
        <q-form @submit.prevent="submitAssignment">
          <div class="row q-col-gutter-md">
            <div class="col-12 col-md-6">
              <q-select
                v-if="isBookingMode"
                v-model="bookingFamilyIds"
                :options="bookingFamilyOptions"
                label="Famiglie"
                outlined
                dense
                multiple
                use-input
                use-chips
                emit-value
                map-options
                input-debounce="0"
                option-label="label"
                option-value="value"
                :loading="staffStore.assistitiLoading"
                :disable="isSavingAssignment"
                @filter="filterFamilies"
              >
                <template #prepend>
                  <q-icon name="groups" aria-hidden="true" />
                </template>
              </q-select>
              <q-select
                v-else
                v-model="form.assistitoId"
                :options="familyOptions"
                label="Famiglia"
                outlined
                dense
                use-input
                emit-value
                map-options
                input-debounce="0"
                option-label="label"
                option-value="value"
                :loading="staffStore.assistitiLoading"
                :disable="isSavingAssignment"
                @filter="filterFamilies"
              >
                <template #prepend>
                  <q-icon name="groups" aria-hidden="true" />
                </template>
              </q-select>
            </div>
            <div v-if="!isBookingMode || preselectedVolunteerId" class="col-12 col-md-6">
              <q-select
                v-model="form.volontarioId"
                :options="volunteerOptions"
                label="Volontario"
                outlined
                dense
                use-input
                emit-value
                map-options
                input-debounce="0"
                option-label="label"
                option-value="value"
                :loading="adminStore.volunteersLoading"
                :disable="isSavingAssignment || isBookingMode"
                @filter="filterVolunteers"
              >
                <template #prepend>
                  <q-icon name="volunteer_activism" aria-hidden="true" />
                </template>
              </q-select>
            </div>
            <div v-else class="col-12 col-md-6">
              <q-input
                model-value="Nessun volontario collegato alla prenotazione"
                label="Volontario"
                outlined
                dense
                readonly
                disable
              />
            </div>
          </div>

          <q-banner
            v-if="staffStore.assistitiError || adminStore.volunteersError || staffStore.associationError"
            class="banco-error-banner q-mt-md"
            rounded
          >
            {{ staffStore.assistitiError || adminStore.volunteersError || staffStore.associationError }}
          </q-banner>
          <q-banner v-if="adminStore.assignmentError" class="banco-error-banner q-mt-md" rounded>
            {{ adminStore.assignmentError }}
          </q-banner>

          <div class="row justify-end q-mt-md">
            <q-btn
              type="submit"
              unelevated
              no-caps
              color="primary"
              :icon="isBookingMode ? 'link' : 'add_link'"
              :label="isBookingMode ? 'Associa famiglie' : 'Aggiungi collegamento'"
              :loading="isSavingAssignment"
              :disable="!canSubmit || isSavingAssignment"
            />
          </div>
        </q-form>
      </q-card>

      <q-card class="banco-card q-pa-md q-mb-md">
        <q-input
          v-model="search"
          outlined
          dense
          clearable
          label="Cerca famiglia o volontario"
          aria-label="Cerca assegnazioni"
        >
          <template #prepend>
            <q-icon name="search" />
          </template>
        </q-input>
        <div class="text-caption text-muted q-mt-sm">
          {{ filteredAssignments.length }} di {{ adminStore.assignments.length }} assegnazioni
        </div>
      </q-card>

      <q-banner v-if="adminStore.assignmentsError" class="banco-error-banner q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ adminStore.assignmentsError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="refresh"
            label="Riprova"
            @click="adminStore.loadAssignments()"
          />
        </div>
      </q-banner>

      <div v-if="adminStore.assignmentsLoading" class="column q-gutter-sm">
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
        v-else-if="!filteredAssignments.length"
        :title="search ? 'Nessuna assegnazione trovata' : 'Nessuna assegnazione'"
        :description="
          search
            ? 'Modifica la ricerca.'
            : 'Crea il primo collegamento tra una famiglia e un volontario.'
        "
        icon="link"
      />

      <div v-else class="column q-gutter-sm">
        <EntityCard
          v-for="assignment in filteredAssignments"
          :key="assignment.id"
          class="assignment-card"
          icon="link"
          :title="assignment.assistito?.referente || 'Famiglia non disponibile'"
          :subtitle="assignment.assistito?.codice ? `Codice ${assignment.assistito.codice}` : ''"
          side-align="top"
        >
          <div class="entity-row">
            <q-icon
              name="volunteer_activism"
              size="16px"
              class="entity-row__icon text-muted"
              aria-hidden="true"
            />
            <span class="text-body2 text-ink break-text">
              {{ assignment.volontario?.nome || assignment.volontario?.email || 'Volontario non disponibile' }}
            </span>
          </div>
          <div v-if="assignment.volontario?.email" class="entity-row">
            <q-icon name="mail" size="16px" class="entity-row__icon text-muted" aria-hidden="true" />
            <span class="text-body2 text-ink break-text">{{ assignment.volontario.email }}</span>
          </div>

          <template #actions>
            <q-btn
              flat
              round
              dense
              icon="link_off"
              color="negative"
              class="icon-action"
              aria-label="Rimuovi assegnazione"
              :loading="adminStore.savingAssignment"
              @click="openRemove(assignment)"
            >
              <q-tooltip>Rimuovi assegnazione</q-tooltip>
            </q-btn>
          </template>
        </EntityCard>
      </div>
    </div>

    <q-dialog v-model="removeOpen">
      <q-card class="confirm-card">
        <q-card-section>
          <div class="text-h6 text-primary">Rimuovi assegnazione</div>
          <div class="text-body2 text-ink q-mt-xs">
            Vuoi scollegare
            <strong>{{ removeTarget?.assistito?.referente || 'questa famiglia' }}</strong>
            da
            <strong>{{ removeTarget?.volontario?.nome || removeTarget?.volontario?.email || 'questo volontario' }}</strong>?
          </div>
        </q-card-section>
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat no-caps label="Annulla" :disable="isSavingAssignment" @click="removeOpen = false" />
          <q-btn
            unelevated
            no-caps
            color="negative"
            label="Rimuovi"
            icon="link_off"
            :loading="adminStore.savingAssignment"
            @click="confirmRemove"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { Notify } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import EntityCard from 'src/components/Common/EntityCard.vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import { useAdminStore } from 'src/stores/admin'
import { useStaffStore } from 'src/stores/staff'

const route = useRoute()
const router = useRouter()
const adminStore = useAdminStore()
const staffStore = useStaffStore()

const bookingId = computed(() => String(route.query.booking || '').trim())
const isBookingMode = computed(() => Boolean(bookingId.value))
const preselectedVolunteerId = computed(() => String(route.query.volontario || '').trim())
const returnPath = computed(() => {
  const raw = String(route.query.ritorno || '')
  return raw.startsWith('/distribuzione') ? raw : '/distribuzione'
})
const isSavingAssignment = computed(
  () => adminStore.savingAssignment || staffStore.associatingBooking
)

const form = ref({ assistitoId: '', volontarioId: '' })
const bookingFamilyIds = ref([])
const familyFilter = ref('')
const volunteerFilter = ref('')
const search = ref('')
const formOpen = ref(false)
const removeOpen = ref(false)
const removeTarget = ref(null)

function buildFamilyOptions({ onlyActive = false } = {}) {
  const term = familyFilter.value.trim().toLowerCase()
  return staffStore.assistiti
    .filter((assistito) => {
      if (onlyActive && assistito.stato && assistito.stato !== 'attivo') return false
      if (!term) return true
      return [assistito.referente, assistito.codice, assistito.telefono].some((value) =>
        String(value || '').toLowerCase().includes(term)
      )
    })
    .map((assistito) => ({
      label: [assistito.referente || 'Famiglia', assistito.codice]
        .filter(Boolean)
        .join(' · '),
      value: assistito.id
    }))
}

const familyOptions = computed(() => buildFamilyOptions())
const bookingFamilyOptions = computed(() => buildFamilyOptions({ onlyActive: true }))

const volunteerOptions = computed(() => {
  const term = volunteerFilter.value.trim().toLowerCase()
  return adminStore.volunteers
    .filter((volunteer) => {
      if (!term) return true
      return [volunteer.nome, volunteer.email, volunteer.telefono].some((value) =>
        String(value || '').toLowerCase().includes(term)
      )
    })
    .map((volunteer) => ({
      label: [volunteer.nome, volunteer.email].filter(Boolean).join(' · '),
      value: volunteer.id
    }))
})

const preselectedVolunteerLabel = computed(() => {
  const volunteer = adminStore.volunteers.find(
    (item) => item.id === preselectedVolunteerId.value
  )
  return volunteer ? [volunteer.nome, volunteer.email].filter(Boolean).join(' · ') : ''
})

const canSubmit = computed(() =>
  isBookingMode.value
    ? bookingFamilyIds.value.length > 0
    : Boolean(form.value.assistitoId && form.value.volontarioId)
)

const filteredAssignments = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term) return adminStore.assignments
  return adminStore.assignments.filter((assignment) =>
    [
      assignment.assistito?.referente,
      assignment.assistito?.codice,
      assignment.volontario?.nome,
      assignment.volontario?.email
    ].some((value) => String(value || '').toLowerCase().includes(term))
  )
})

function toggleForm() {
  formOpen.value = !formOpen.value
  if (!formOpen.value) {
    form.value = { assistitoId: '', volontarioId: '' }
    familyFilter.value = ''
    volunteerFilter.value = ''
  }
}

function filterFamilies(value, update) {
  familyFilter.value = value
  update()
}

function filterVolunteers(value, update) {
  volunteerFilter.value = value
  update()
}

async function refresh() {
  await Promise.all([
    staffStore.loadAssistiti(),
    adminStore.loadVolunteers(),
    adminStore.loadAssignments()
  ])
}

async function submitAssignment() {
  if (isBookingMode.value) {
    staffStore.clearAssociationError()
    if (!bookingFamilyIds.value.length) return
    const ok = await staffStore.associateBookingFamily({
      bookingId: bookingId.value,
      assistitoIds: bookingFamilyIds.value
    })
    if (!ok) return
    Notify.create({ type: 'positive', message: 'Famiglie associate alla prenotazione.' })
    await router.push(returnPath.value)
    return
  }

  const created = await adminStore.addAssignment(form.value)
  if (!created) return
  form.value = { assistitoId: '', volontarioId: '' }
  familyFilter.value = ''
  volunteerFilter.value = ''
  Notify.create({ type: 'positive', message: 'Assegnazione creata.' })
}

function openRemove(assignment) {
  adminStore.clearAssignmentError()
  removeTarget.value = assignment
  removeOpen.value = true
}

async function confirmRemove() {
  if (!removeTarget.value) return
  const removed = await adminStore.removeAssignment(removeTarget.value.id)
  if (!removed) return
  removeOpen.value = false
  removeTarget.value = null
  Notify.create({ type: 'positive', message: 'Assegnazione rimossa.' })
}

onMounted(async () => {
  await refresh()
  if (!isBookingMode.value) return

  if (
    preselectedVolunteerId.value &&
    adminStore.volunteers.some((volunteer) => volunteer.id === preselectedVolunteerId.value)
  ) {
    form.value.volontarioId = preselectedVolunteerId.value
  }

  const validIds = new Set(staffStore.assistiti.map((assistito) => assistito.id))
  const fromQuery = String(route.query.famiglie || '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => validIds.has(id))
  let initial = fromQuery
  if (!initial.length && preselectedVolunteerId.value) {
    initial = (adminStore.assignments || [])
      .filter(
        (assignment) =>
          assignment.volontario?.id === preselectedVolunteerId.value &&
          assignment.assistito?.id &&
          validIds.has(assignment.assistito.id)
      )
      .map((assignment) => assignment.assistito.id)
  }
  bookingFamilyIds.value = [...new Set(initial)]
})
</script>

<style scoped>
.confirm-card {
  width: min(520px, 94vw);
  border-radius: 18px;
}

.break-text {
  overflow-wrap: anywhere;
}
</style>
