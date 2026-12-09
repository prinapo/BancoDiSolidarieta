<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader
        title="Assegnazioni"
        subtitle="Collega famiglie e volontari per le consegne."
      >
        <template #actions>
          <q-btn
            outline
            no-caps
            color="primary"
            icon="refresh"
            label="Aggiorna"
            :loading="adminStore.assignmentsLoading"
            @click="refresh"
          />
        </template>
      </PageHeader>

      <q-card class="banco-card q-pa-md q-mb-md">
        <div class="text-subtitle1 text-primary text-weight-bold q-mb-sm">
          Nuova assegnazione
        </div>
        <q-form @submit.prevent="submitAssignment">
          <div class="row q-col-gutter-md">
            <div class="col-12 col-md-6">
              <q-select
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
                :disable="adminStore.savingAssignment"
                @filter="filterFamilies"
              >
                <template #prepend>
                  <q-icon name="groups" aria-hidden="true" />
                </template>
              </q-select>
            </div>
            <div class="col-12 col-md-6">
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
                :disable="adminStore.savingAssignment"
                @filter="filterVolunteers"
              >
                <template #prepend>
                  <q-icon name="volunteer_activism" aria-hidden="true" />
                </template>
              </q-select>
            </div>
          </div>

          <q-banner
            v-if="staffStore.assistitiError || adminStore.volunteersError"
            class="banco-error-banner q-mt-md"
            rounded
          >
            {{ staffStore.assistitiError || adminStore.volunteersError }}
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
              icon="add_link"
              label="Aggiungi collegamento"
              :loading="adminStore.savingAssignment"
              :disable="!form.assistitoId || !form.volontarioId"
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
        <q-card v-for="assignment in filteredAssignments" :key="assignment.id" class="banco-card q-pa-md">
          <div class="row no-wrap q-gutter-md items-center">
            <div class="assignment-icon flex flex-center" aria-hidden="true">
              <q-icon name="link" size="22px" />
            </div>
            <div class="col" style="min-width: 0">
              <div class="text-subtitle1 text-weight-bold text-ink break-text">
                {{ assignment.assistito?.referente || 'Famiglia non disponibile' }}
              </div>
              <div class="text-caption text-muted">
                <span v-if="assignment.assistito?.codice">
                  Codice {{ assignment.assistito.codice }} ·
                </span>
                Volontario:
                {{ assignment.volontario?.nome || assignment.volontario?.email || 'non disponibile' }}
              </div>
              <div v-if="assignment.volontario?.email" class="text-body2 text-ink q-mt-xs break-text">
                <q-icon name="mail" size="15px" class="q-mr-xs" aria-hidden="true" />
                {{ assignment.volontario.email }}
              </div>
            </div>
            <q-btn
              outline
              no-caps
              color="negative"
              icon="link_off"
              label="Rimuovi"
              :loading="adminStore.savingAssignment"
              @click="openRemove(assignment)"
            />
          </div>
        </q-card>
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
          <q-btn flat no-caps label="Annulla" :disable="adminStore.savingAssignment" @click="removeOpen = false" />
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
import EmptyState from 'src/components/Staff/EmptyState.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import { useAdminStore } from 'src/stores/admin'
import { useStaffStore } from 'src/stores/staff'

const adminStore = useAdminStore()
const staffStore = useStaffStore()

const form = ref({ assistitoId: '', volontarioId: '' })
const familyFilter = ref('')
const volunteerFilter = ref('')
const search = ref('')
const removeOpen = ref(false)
const removeTarget = ref(null)

const familyOptions = computed(() => {
  const term = familyFilter.value.trim().toLowerCase()
  return staffStore.assistiti
    .filter((assistito) => {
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
})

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

onMounted(refresh)
</script>

<style scoped>
.assignment-icon {
  width: 44px;
  height: 44px;
  flex: 0 0 44px;
  border-radius: 14px;
  background: var(--banco-primary-soft);
  color: var(--banco-primary);
}

.confirm-card {
  width: min(520px, 94vw);
  border-radius: 18px;
}

.break-text {
  overflow-wrap: anywhere;
}
</style>
