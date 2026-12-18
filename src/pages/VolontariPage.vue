<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader
        title="Volontari"
        subtitle="Anagrafica dei volontari, contatti e account collegati."
      >
        <template #actions>
          <q-btn
            flat
            round
            dense
            icon="refresh"
            aria-label="Aggiorna volontari"
            :loading="store.volunteersLoading"
            @click="store.loadVolunteers()"
          >
            <q-tooltip>Aggiorna</q-tooltip>
          </q-btn>
          <q-btn
            v-if="auth.isManager"
            unelevated
            no-caps
            color="primary"
            icon="person_add"
            label="Aggiungi volontario"
            @click="openCreate"
          />
        </template>
      </PageHeader>

      <q-card class="banco-card q-pa-md q-mb-md">
        <q-input
          v-model="search"
          outlined
          dense
          clearable
          label="Cerca nome, email, telefono o stato"
          aria-label="Cerca volontari"
        >
          <template #prepend>
            <q-icon name="search" />
          </template>
        </q-input>
        <div class="text-caption text-muted q-mt-sm">
          {{ filteredVolunteers.length }} di {{ store.volunteers.length }} volontari
        </div>
      </q-card>

      <q-banner v-if="store.volunteersError" class="banco-error-banner q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.volunteersError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="refresh"
            label="Riprova"
            @click="store.loadVolunteers()"
          />
        </div>
      </q-banner>

      <div v-if="store.volunteersLoading" class="column q-gutter-sm">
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
        v-else-if="!filteredVolunteers.length"
        :title="search ? 'Nessun volontario trovato' : 'Nessun volontario'"
        :description="
          search
            ? 'Modifica la ricerca.'
            : 'Non risultano volontari registrati. Aggiungine uno per iniziare.'
        "
        icon="volunteer_activism"
      >
        <q-btn
          v-if="!search && auth.isManager"
          unelevated
          no-caps
          color="primary"
          icon="person_add"
          label="Aggiungi volontario"
          class="q-mt-md"
          @click="openCreate"
        />
      </EmptyState>

      <div v-else class="column q-gutter-sm">
        <EntityCard
          v-for="volunteer in filteredVolunteers"
          :key="volunteer.id"
          class="volunteer-card"
          clickable
          icon="volunteer_activism"
          :title="volunteer.nome || 'Nome non disponibile'"
          :aria-label="`Modifica ${volunteer.nome || 'volontario'}`"
          @activate="openEdit(volunteer)"
        >
          <template #badge>
            <StatusBadge :status="volunteer.stato" kind="volontario" />
          </template>

          <div class="entity-row">
            <q-icon name="mail" size="16px" class="entity-row__icon text-muted" aria-hidden="true" />
            <span v-if="volunteer.email" class="text-body2 text-ink break-text">{{ volunteer.email }}</span>
            <span v-else class="text-body2 text-muted">Nessuna email</span>
          </div>

          <div v-if="volunteer.telefono" class="entity-row">
            <q-icon name="call" size="16px" class="entity-row__icon text-muted" aria-hidden="true" />
            <span class="text-body2 text-ink">{{ volunteer.telefono }}</span>
          </div>

          <div class="entity-row">
            <q-icon
              :name="volunteer.user ? 'verified_user' : 'person_off'"
              size="16px"
              class="entity-row__icon"
              :class="volunteer.user ? 'text-primary' : 'text-muted'"
              aria-hidden="true"
            />
            <span
              class="text-caption"
              :class="volunteer.user ? 'text-primary' : 'text-muted'"
            >
              <template v-if="volunteer.user">
                Account collegato: {{ volunteer.user.email || 'sì' }}
              </template>
              <template v-else>Nessun account collegato</template>
            </span>
          </div>

          <div v-if="volunteer.note" class="entity-row">
            <span class="text-body2 text-muted text-pre-wrap break-text">{{ volunteer.note }}</span>
          </div>
        </EntityCard>
      </div>
    </div>

    <q-dialog v-model="dialogOpen" persistent :maximized="isMobile">
      <q-card class="entity-dialog-card">
        <q-card-section class="row items-start no-wrap q-pb-sm">
          <div class="col">
            <div class="text-h6 text-primary">
              {{ editingId ? 'Modifica volontario' : 'Nuovo volontario' }}
            </div>
            <div class="text-caption text-muted q-mt-xs">
              Nome e cognome sono separati. L’email è utile per collegare le prenotazioni
              ma può essere lasciata vuota.
            </div>
          </div>
        </q-card-section>

        <q-separator />

        <q-card-section class="dialog-scroll">
          <q-form id="volunteer-form" @submit.prevent="submit">
            <div class="row q-col-gutter-md">
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="form.nome"
                  label="Nome"
                  outlined
                  dense
                  required
                  :disable="store.savingVolunteer"
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="form.cognome"
                  label="Cognome"
                  outlined
                  dense
                  required
                  :disable="store.savingVolunteer"
                />
              </div>
            </div>
            <q-input
              v-model="form.email"
              label="Email (opzionale)"
              type="email"
              outlined
              dense
              autocomplete="email"
              class="q-mt-md"
              :disable="store.savingVolunteer"
              hint="Può essere vuota: il volontario resta valido."
            />
            <q-input
              v-model="form.telefono"
              label="Telefono (opzionale)"
              type="tel"
              outlined
              dense
              autocomplete="tel"
              class="q-mt-md"
              :disable="store.savingVolunteer"
            />
            <q-select
              v-model="form.stato"
              :options="stateOptions"
              label="Stato"
              outlined
              dense
              emit-value
              map-options
              class="q-mt-md"
              :disable="store.savingVolunteer"
            />
            <q-input
              v-model="form.note"
              label="Note (opzionale)"
              type="textarea"
              outlined
              dense
              autogrow
              class="q-mt-md"
              :disable="store.savingVolunteer"
            />

            <q-banner
              v-if="editingVolunteer"
              class="q-mt-md"
              :class="editingVolunteer.user ? 'bg-primary-soft text-primary-strong' : 'bg-surface-alt text-muted'"
              rounded
              dense
            >
              <template #avatar>
                <q-icon
                  :name="editingVolunteer.user ? 'verified_user' : 'person_off'"
                  aria-hidden="true"
                />
              </template>
              <span v-if="editingVolunteer.user">
                Account collegato: {{ editingVolunteer.user.email || editingVolunteer.user.nome || 'sì' }}
              </span>
              <span v-else>Nessun account collegato a questo volontario.</span>
            </q-banner>

            <template v-if="editingId">
              <q-separator class="q-my-md" />
              <div class="section-title">Stato e azioni</div>
              <div class="row q-gutter-sm">
                <q-btn
                  v-if="editingVolunteer?.user && auth.isManager"
                  outline
                  no-caps
                  color="warning"
                  icon="link_off"
                  label="Scollega account"
                  :disable="store.savingVolunteer"
                  @click="unlinkAccount"
                />
                <q-btn
                  v-if="auth.isAdmin"
                  outline
                  no-caps
                  color="negative"
                  icon="delete_outline"
                  label="Elimina volontario"
                  :disable="store.savingVolunteer || Boolean(editingVolunteer?.user)"
                  @click="deleteVolunteer"
                />
                <q-btn
                  v-if="form.stato !== 'sospeso'"
                  outline
                  no-caps
                  color="primary"
                  icon="pause_circle"
                  label="Metti in pausa"
                  :disable="store.savingVolunteer"
                  @click="pauseVolunteer"
                />
              </div>
              <p
                v-if="editingVolunteer?.user && auth.isAdmin"
                class="text-caption text-muted q-mt-sm q-mb-none"
              >
                Per eliminare il volontario devi prima scollegare l’account.
              </p>
            </template>

            <q-banner v-if="store.volunteerError" class="banco-error-banner q-mt-md" rounded>
              {{ store.volunteerError }}
            </q-banner>
          </q-form>

          <template v-if="editingId">
            <q-separator class="q-my-md" />
            <AssignmentsPanel
              mode="volunteer"
              :entity-id="editingId"
              :assignments="store.assignments"
              :options="familyOptions"
              :loading="store.assignmentsLoading || staffStore.assistitiLoading"
              :saving="store.savingAssignment"
              :error="store.assignmentError"
              @add="addFamilyToVolunteer"
              @remove="removeAssignment"
              @create="openCreateFamily"
            />
          </template>
        </q-card-section>

        <q-card-actions class="dialog-footer">
          <q-btn
            flat
            no-caps
            label="Annulla"
            :disable="store.savingVolunteer"
            @click="closeDialog"
          />
          <q-space />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="save"
            :label="editingId ? 'Salva modifiche' : 'Crea volontario'"
            :loading="store.savingVolunteer"
            @click="submit"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <AssistitoEditDialog
      v-model="familyDialogOpen"
      :assistito="null"
      :saving="staffStore.savingAssistito"
      :error="staffStore.assistitoError"
      @save="saveNewFamilyAndLink"
    />
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { Dialog, Notify, useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import AssistitoEditDialog from 'src/components/Staff/AssistitoEditDialog.vue'
import EntityCard from 'src/components/Common/EntityCard.vue'
import AssignmentsPanel from 'src/components/Staff/AssignmentsPanel.vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import StatusBadge from 'src/components/Staff/StatusBadge.vue'
import { useAdminStore } from 'src/stores/admin'
import { useAuthStore } from 'src/stores/auth'
import { useStaffStore } from 'src/stores/staff'
import { VOLUNTEER_STATES, isValidEmail } from 'src/utils/staff'

const $q = useQuasar()
const isMobile = computed(() => $q.screen.lt.sm)
const auth = useAuthStore()
const store = useAdminStore()
const staffStore = useStaffStore()
const route = useRoute()
const router = useRouter()
const search = ref('')
const dialogOpen = ref(false)
const familyDialogOpen = ref(false)
const editingId = ref(null)
const editingVolunteer = ref(null)
const form = ref(defaultForm())

const stateOptions = [
  { label: 'Attivo', value: 'attivo' },
  { label: 'Da verificare', value: 'da_verificare' },
  { label: 'Sospeso', value: 'sospeso' }
]

const familyOptions = computed(() =>
  (staffStore.assistiti || []).map((assistito) => ({
    id: assistito.id,
    label: assistito.referente || assistito.codice || 'Famiglia',
    meta: assistito.codice ? `Codice ${assistito.codice}` : ''
  }))
)

function defaultForm() {
  return {
    nome: '',
    cognome: '',
    email: '',
    telefono: '',
    stato: 'attivo',
    note: ''
  }
}

const filteredVolunteers = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term) return store.volunteers
  return store.volunteers.filter((volunteer) =>
    [
      volunteer.nome,
      volunteer.firstName,
      volunteer.cognome,
      volunteer.email,
      volunteer.telefono,
      volunteer.stato,
      volunteer.note,
      volunteer.user?.email
    ].some((value) => String(value || '').toLowerCase().includes(term))
  )
})

function resetForm(volunteer = null) {
  store.clearVolunteerError()
  if (!volunteer) {
    editingId.value = null
    editingVolunteer.value = null
    form.value = defaultForm()
    return
  }
  editingId.value = volunteer.id
  editingVolunteer.value = volunteer
  form.value = {
    nome: volunteer.firstName || volunteer.nome || '',
    cognome: volunteer.cognome || '',
    email: volunteer.email || '',
    telefono: volunteer.telefono || '',
    stato: VOLUNTEER_STATES.includes(volunteer.stato) ? volunteer.stato : 'attivo',
    note: volunteer.note || ''
  }
}

function openCreate() {
  resetForm()
  dialogOpen.value = true
}

function openEdit(volunteer) {
  resetForm(volunteer)
  dialogOpen.value = true
}

function closeDialog() {
  if (store.savingVolunteer) return
  dialogOpen.value = false
  store.clearVolunteerError()
}

function unlinkAccount() {
  const volunteer = editingVolunteer.value
  if (!volunteer?.user) return
  const email = volunteer.user.email || ''
  const label = email ? `L’account ${email} verrà eliminato.` : 'L’account verrà eliminato.'
  Dialog.create({
    title: 'Scollegare l’account?',
    message: `${label} Il volontario resterà in anagrafica e potrà ricevere un nuovo account.`,
    cancel: true,
    persistent: true,
    ok: { label: 'Scollega', color: 'warning', unelevated: true }
  }).onOk(async () => {
    const ok = await store.unlinkVolunteerAccount(volunteer.id)
    if (!ok) return
    editingVolunteer.value = { ...volunteer, user: null, userId: null }
    Notify.create({
      type: 'positive',
      message: 'Account scollegato. Il volontario è rimasto in anagrafica.'
    })
  })
}

function deleteVolunteer() {
  const volunteer = editingVolunteer.value
  if (!volunteer || volunteer.user) return
  const name = [volunteer.firstName || volunteer.nome, volunteer.cognome]
    .filter(Boolean)
    .join(' ')
  Dialog.create({
    title: 'Eliminare il volontario?',
    message: `${name || 'Il volontario'} verrà rimosso dall’anagrafica. Le assegnazioni collegate saranno eliminate e le prenotazioni passate resteranno senza volontario. L’operazione non si può annullare.`,
    cancel: true,
    persistent: true,
    ok: { label: 'Elimina', color: 'negative', unelevated: true }
  }).onOk(async () => {
    const ok = await store.deleteVolunteer(volunteer.id)
    if (!ok) return
    dialogOpen.value = false
    Notify.create({ type: 'positive', message: 'Volontario eliminato.' })
  })
}

async function pauseVolunteer() {
  if (!editingId.value) return
  const saved = await store.saveVolunteer(editingId.value, {
    ...form.value,
    stato: 'sospeso'
  })
  if (!saved) return
  form.value.stato = 'sospeso'
  dialogOpen.value = false
  Notify.create({ type: 'positive', message: 'Volontario messo in pausa.' })
}

async function addFamilyToVolunteer(familyId) {
  if (!editingId.value) return
  store.clearAssignmentError()
  const created = await store.addAssignment({
    volontarioId: editingId.value,
    assistitoId: familyId
  })
  if (created) Notify.create({ type: 'positive', message: 'Famiglia collegata.' })
}

async function removeAssignment(assignmentId) {
  store.clearAssignmentError()
  const removed = await store.removeAssignment(assignmentId)
  if (removed) Notify.create({ type: 'positive', message: 'Famiglia scollegata.' })
}

function openCreateFamily() {
  staffStore.clearAssistitoError()
  familyDialogOpen.value = true
}

async function saveNewFamilyAndLink(form) {
  if (!editingId.value) return
  const created = await staffStore.createAssistito(form)
  if (!created) return
  familyDialogOpen.value = false
  const linked = await store.addAssignment({
    volontarioId: editingId.value,
    assistitoId: created.id
  })
  if (linked) {
    Notify.create({ type: 'positive', message: 'Famiglia creata e collegata.' })
  } else {
    Notify.create({
      type: 'warning',
      message: 'Famiglia creata, ma il collegamento non è riuscito: riprova dalla sezione Famiglie assegnate.'
    })
  }
}

function validate() {
  if (!form.value.nome.trim()) return 'Il nome del volontario è obbligatorio.'
  if (!form.value.cognome.trim()) return 'Il cognome del volontario è obbligatorio.'
  if (form.value.email.trim() && !isValidEmail(form.value.email)) {
    return 'Inserisci un indirizzo email valido.'
  }
  if (!VOLUNTEER_STATES.includes(form.value.stato)) {
    return 'Seleziona uno stato valido per il volontario.'
  }
  return ''
}

async function submit() {
  const error = validate()
  if (error) {
    store.volunteerError = error
    return
  }
  const wasEditing = Boolean(editingId.value)
  const saved = await store.saveVolunteer(editingId.value, form.value)
  if (!saved) return
  dialogOpen.value = false
  Notify.create({
    type: 'positive',
    message: wasEditing ? 'Volontario aggiornato.' : 'Volontario creato.'
  })

  const assistitoId = String(route.query.assistito || '').trim()
  if (!wasEditing && assistitoId) {
    const newId = saved?.volunteer?.id || saved?.volunteer_id || null
    if (newId) {
      const linked = await store.addAssignment({
        volontarioId: newId,
        assistitoId
      })
      if (!linked) {
        Notify.create({
          type: 'warning',
          message: 'Volontario creato, ma il collegamento alla famiglia non è riuscito.'
        })
      }
    }
    await router.push(route.query.ritorno === '/assistiti' ? '/assistiti' : '/volontari')
  }
}

onMounted(async () => {
  await Promise.all([
    store.loadVolunteers(),
    store.loadAssignments(),
    staffStore.loadAssistiti()
  ])
  if (route.query.nuovo === '1') openCreate()
})
</script>

<style scoped>
.break-text {
  overflow-wrap: anywhere;
}

.section-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--banco-primary);
  margin-bottom: 10px;
}
</style>
