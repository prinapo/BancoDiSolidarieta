<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader
        title="Utenti"
        subtitle="Account staff, livello di accesso e collegamento ai volontari."
      >
        <template #actions>
          <q-btn
            outline
            no-caps
            color="primary"
            icon="refresh"
            label="Aggiorna"
            :loading="store.usersLoading"
            @click="store.loadUsers()"
          />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="person_add"
            label="Crea account"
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
          label="Cerca nome, email, livello o volontario"
          aria-label="Cerca utenti"
        >
          <template #prepend>
            <q-icon name="search" />
          </template>
        </q-input>
        <div class="text-caption text-muted q-mt-sm">
          {{ filteredUsers.length }} di {{ store.users.length }} utenti
        </div>
      </q-card>

      <q-banner v-if="store.usersError" class="banco-error-banner q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.usersError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="refresh"
            label="Riprova"
            @click="store.loadUsers()"
          />
        </div>
      </q-banner>

      <q-banner v-if="store.passwordError" class="banco-error-banner q-mb-md" rounded role="alert">
        {{ store.passwordError }}
      </q-banner>

      <q-banner v-if="store.levelError" class="banco-error-banner q-mb-md" rounded role="alert">
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.levelError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="close"
            label="Chiudi"
            @click="store.clearLevelError()"
          />
        </div>
      </q-banner>

      <div v-if="store.usersLoading" class="column q-gutter-sm">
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
        v-else-if="!filteredUsers.length"
        :title="search ? 'Nessun utente trovato' : 'Nessun utente'"
        :description="
          search
            ? 'Modifica la ricerca.'
            : 'Non risultano account staff. Creane uno per iniziare.'
        "
        icon="manage_accounts"
      >
        <q-btn
          v-if="!search"
          unelevated
          no-caps
          color="primary"
          icon="person_add"
          label="Crea account"
          class="q-mt-md"
          @click="openCreate"
        />
      </EmptyState>

      <div v-else class="column q-gutter-sm">
        <q-card v-for="user in filteredUsers" :key="user.id" class="banco-card q-pa-md">
          <div class="user-row">
            <div class="user-avatar flex flex-center" aria-hidden="true">
              <q-icon name="account_circle" size="24px" />
            </div>

            <div class="user-info">
              <div class="row items-center q-gutter-sm wrap">
                <span class="text-subtitle1 text-weight-bold text-ink">
                  {{ user.name || 'Utente senza nome' }}
                </span>
                <q-badge
                  rounded
                  :color="levelColor(user.level)"
                  class="level-badge"
                  :label="levelLabel(user.level) || 'Livello non disponibile'"
                />
              </div>

              <div class="text-body2 text-ink q-mt-xs break-text">
                <q-icon name="mail" size="16px" class="q-mr-xs" aria-hidden="true" />
                {{ user.email || 'Email non disponibile' }}
              </div>

              <div class="row items-center q-gutter-sm q-mt-xs text-caption text-muted">
                <span v-if="user.roleName">Ruolo: {{ user.roleName }}</span>
                <span v-if="user.status">Stato: {{ user.status }}</span>
                <q-badge v-if="user.mustChangePassword" color="warning" label="Password da cambiare" />
                <span v-if="user.volontario">
                  Volontario: {{ user.volontario.nome || user.volontario.email || 'collegato' }}
                </span>
              </div>
            </div>

            <div class="level-select">
              <q-select
                :model-value="user.level"
                :options="levelOptions"
                label="Livello"
                outlined
                dense
                emit-value
                map-options
                class="level-field full-width"
                :aria-label="`Livello di ${user.name || user.email}`"
                :loading="store.levelSavingId === user.id"
                :disable="Boolean(store.levelSavingId)"
                @update:model-value="requestLevelChange(user, $event)"
              />
              <q-btn
                v-if="!user.directusAdmin && user.level !== 'admin'"
                flat
                dense
                no-caps
                color="primary"
                icon="lock_reset"
                label="Reset password"
                class="q-mt-xs full-width"
                :loading="store.resettingPasswordId === user.id"
                :disable="Boolean(store.levelSavingId) || Boolean(store.resettingPasswordId)"
                @click="resetPassword(user)"
              />
            </div>
          </div>
        </q-card>
      </div>
    </div>

    <q-dialog v-model="levelDialogOpen">
      <q-card class="confirm-card">
        <q-card-section>
          <div class="text-h6 text-primary">Cambia livello di accesso</div>
          <div class="text-body2 text-muted q-mt-xs">
            {{ pendingUser?.name || pendingUser?.email }}
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <p class="text-body2 text-ink q-mb-sm">
            Livello attuale:
            <strong>{{ levelLabel(pendingUser?.level) || 'non disponibile' }}</strong>
            <br />
            Nuovo livello:
            <strong>{{ levelLabel(pendingLevel) || 'non selezionato' }}</strong>
          </p>
          <q-banner
            v-if="pendingUser?.directusAdmin && pendingLevel !== 'admin'"
            class="banco-warning-banner"
            rounded
            dense
          >
            Questo account è amministratore Directus. Cambiando livello perderà
            l’accesso a Directus Studio.
          </q-banner>
          <q-banner
            v-if="pendingUser?.lastDirectusAdmin && pendingLevel !== 'admin'"
            class="banco-warning-banner q-mt-sm"
            rounded
            dense
          >
            È l’ultimo amministratore Directus attivo: il server rifiuterà il
            declassamento.
          </q-banner>
          <q-banner
            v-else-if="pendingUser?.level === 'admin' && pendingLevel !== 'admin'"
            class="banco-warning-banner"
            rounded
            dense
          >
            Se questo è l’ultimo amministratore attivo, il server rifiuterà
            l’operazione.
          </q-banner>
          <q-banner
            v-if="store.levelError"
            class="banco-error-banner q-mt-sm"
            rounded
            role="alert"
          >
            {{ store.levelError }}
          </q-banner>
        </q-card-section>
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat no-caps label="Annulla" :disable="Boolean(store.levelSavingId)" @click="closeLevelDialog" />
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Conferma"
            icon="check"
            :loading="Boolean(store.levelSavingId)"
            @click="confirmLevelChange"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="createOpen" persistent>
      <q-card class="create-card">
        <q-card-section>
          <div class="text-h6 text-primary">Crea account</div>
          <div class="text-caption text-muted q-mt-xs">
            La password è temporanea: comunicala all’utente. Gli account Manager e
            Volontario dovranno cambiarla al primo accesso.
          </div>
        </q-card-section>

        <q-card-section class="q-pt-none dialog-body">
          <q-form @submit.prevent="submitCreate">
            <q-select
              v-model="createForm.volontarioId"
              :options="volunteerOptions"
              label="Volontario collegato (opzionale)"
              outlined
              dense
              clearable
              use-input
              emit-value
              map-options
              input-debounce="0"
              option-label="label"
              option-value="value"
              :disable="store.savingUser"
              @filter="filterVolunteers"
            >
              <template #prepend>
                <q-icon name="volunteer_activism" aria-hidden="true" />
              </template>
            </q-select>

            <q-input
              v-model="createForm.email"
              label="Email"
              type="email"
              outlined
              dense
              required
              autocomplete="email"
              class="q-mt-md"
              :disable="store.savingUser || Boolean(selectedVolunteer?.email)"
              :hint="
                selectedVolunteer && !selectedVolunteer.email
                  ? 'Il volontario non ha email: inseriscila per creare l’account.'
                  : 'Precompilata dal volontario.'
              "
            />
            <div class="row q-col-gutter-md q-mt-xs">
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="createForm.firstName"
                  label="Nome"
                  outlined
                  dense
                  :disable="store.savingUser || Boolean(selectedVolunteer)"
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="createForm.lastName"
                  label="Cognome"
                  outlined
                  dense
                  :disable="store.savingUser || Boolean(selectedVolunteer)"
                />
              </div>
            </div>

            <q-banner
              v-if="selectedVolunteer"
              class="bg-primary-soft text-primary-strong q-mt-md"
              rounded
              dense
            >
              Nome, cognome ed email sono compilati dal volontario. Per modificarli usa la
              pagina Volontari.
            </q-banner>

            <q-input
              v-model="createForm.password"
              label="Password temporanea"
              type="password"
              outlined
              dense
              required
              autocomplete="new-password"
              class="q-mt-md"
              :disable="store.savingUser"
            >
              <template #append>
                <q-btn
                  flat
                  dense
                  no-caps
                  color="primary"
                  icon="autorenew"
                  label="Genera"
                  aria-label="Genera password temporanea"
                  :disable="store.savingUser"
                  @click="generatePassword"
                />
              </template>
            </q-input>

            <q-select
              v-model="createForm.level"
              :options="levelOptions"
              label="Livello iniziale"
              outlined
              dense
              emit-value
              map-options
              class="q-mt-md"
              :disable="store.savingUser"
            />

            <q-banner v-if="store.userError" class="banco-error-banner q-mt-md" rounded role="alert">
              {{ store.userError }}
            </q-banner>

            <div class="row justify-end q-gutter-sm q-mt-lg">
              <q-btn flat no-caps label="Annulla" :disable="store.savingUser" @click="closeCreate" />
              <q-btn
                type="submit"
                unelevated
                no-caps
                color="primary"
                icon="person_add"
                label="Crea account"
                :loading="store.savingUser"
              />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Dialog, Notify, copyToClipboard } from 'quasar'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import { useAdminStore } from 'src/stores/admin'
import { generateTemporaryPassword, validatePassword } from 'src/utils/password'
import { LEVELS, levelLabel } from 'src/utils/roles'
import { isValidEmail } from 'src/utils/staff'

const store = useAdminStore()
const search = ref('')

const levelOptions = [
  { label: 'Volontario', value: 'volontario' },
  { label: 'Manager', value: 'manager' },
  { label: 'Amministratore', value: 'admin' }
]

const levelColors = {
  volontario: 'primary',
  manager: 'secondary',
  admin: 'accent'
}

const levelDialogOpen = ref(false)
const pendingUser = ref(null)
const pendingLevel = ref('')

const createOpen = ref(false)
const volunteerFilter = ref('')
const createForm = ref(defaultCreateForm())

function defaultCreateForm() {
  return {
    volontarioId: '',
    email: '',
    firstName: '',
    lastName: '',
    password: generateTemporaryPassword(),
    level: 'volontario'
  }
}

const filteredUsers = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term) return store.users
  return store.users.filter((user) =>
    [
      user.name,
      user.email,
      user.level,
      levelLabel(user.level),
      user.roleName,
      user.status,
      user.volontario?.nome,
      user.volontario?.email
    ].some((value) => String(value || '').toLowerCase().includes(term))
  )
})

const selectedVolunteer = computed(
  () =>
    store.volunteers.find((volunteer) => volunteer.id === createForm.value.volontarioId) ||
    null
)

const volunteerOptions = computed(() => {
  const term = volunteerFilter.value.trim().toLowerCase()
  return store.volunteers
    .filter((volunteer) => !volunteer.userId && !volunteer.user)
    .filter((volunteer) => {
      if (!term) return true
      return [volunteer.nome, volunteer.firstName, volunteer.cognome, volunteer.email].some(
        (value) => String(value || '').toLowerCase().includes(term)
      )
    })
    .map((volunteer) => ({
      label: [volunteer.nome, volunteer.email].filter(Boolean).join(' · '),
      value: volunteer.id
    }))
})

watch(
  () => createForm.value.volontarioId,
  (id) => {
    if (!id) return
    const volunteer = store.volunteers.find((item) => item.id === id)
    if (!volunteer) return
    createForm.value.email = volunteer.email || ''
    createForm.value.firstName = volunteer.firstName || ''
    createForm.value.lastName = volunteer.cognome || ''
  }
)

function levelColor(level) {
  return levelColors[level] || 'grey'
}

function filterVolunteers(value, update) {
  volunteerFilter.value = value
  update()
}

function requestLevelChange(user, level) {
  if (!level || level === user.level) return
  store.clearLevelError()
  pendingUser.value = user
  pendingLevel.value = level
  levelDialogOpen.value = true
}

function closeLevelDialog() {
  if (store.levelSavingId) return
  levelDialogOpen.value = false
  pendingUser.value = null
  pendingLevel.value = ''
  store.clearLevelError()
}

async function confirmLevelChange() {
  if (!pendingUser.value || !pendingLevel.value) return
  const updated = await store.changeUserLevel(pendingUser.value.id, pendingLevel.value)
  if (!updated) return
  const name = pendingUser.value.name || pendingUser.value.email
  const nextLevel = levelLabel(pendingLevel.value)
  levelDialogOpen.value = false
  pendingUser.value = null
  pendingLevel.value = ''
  Notify.create({ type: 'positive', message: `Livello di ${name} aggiornato a ${nextLevel}.` })
}

async function resetPassword(user) {
  const password = generateTemporaryPassword()
  const passwordError = validatePassword(password)
  if (passwordError) {
    store.passwordError = passwordError
    return
  }
  store.clearPasswordError()
  const ok = await store.resetPassword(user.id, password)
  if (!ok) return
  Dialog.create({
    title: 'Password temporanea reimpostata',
    message: `Utente: ${user.name || user.email}\nPassword: ${password}\n\nComunicala all’utente: dovrà cambiarla al primo accesso.`,
    ok: {
      label: 'Copia password',
      color: 'primary',
      unelevated: true
    }
  }).onOk(() => {
    copyToClipboard(password)
      .then(() => Notify.create({ type: 'positive', message: 'Password copiata.' }))
      .catch(() => Notify.create({ type: 'warning', message: 'Copia manuale della password.' }))
  })
}

function openCreate() {
  store.clearUserError()
  createForm.value = defaultCreateForm()
  volunteerFilter.value = ''
  createOpen.value = true
  if (!store.volunteers.length) store.loadVolunteers()
}

function closeCreate() {
  if (store.savingUser) return
  createOpen.value = false
  store.clearUserError()
}

function generatePassword() {
  createForm.value.password = generateTemporaryPassword()
}

function validateCreate() {
  const email = createForm.value.email.trim()
  if (!email || !isValidEmail(email)) {
    return 'Inserisci un indirizzo email valido.'
  }
  if (!createForm.value.password) return 'Inserisci una password temporanea.'
  if (!LEVELS.includes(createForm.value.level)) return 'Seleziona un livello iniziale.'
  return ''
}

async function submitCreate() {
  const error = validateCreate()
  if (error) {
    store.userError = error
    return
  }
  const created = await store.createUser(createForm.value)
  if (!created) return
  createOpen.value = false
  Notify.create({
    type: 'positive',
    message: `Account creato per ${createForm.value.email.trim().toLowerCase()}.`
  })
}

onMounted(() => {
  store.loadUsers()
  store.loadVolunteers()
})
</script>

<style scoped>
.user-avatar {
  width: 44px;
  height: 44px;
  flex: 0 0 44px;
  border-radius: 14px;
  background: var(--banco-primary-soft);
  color: var(--banco-primary);
}

.level-badge {
  font-size: 11px;
  padding: 5px 10px;
}

.user-row {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 200px;
  gap: 16px;
  align-items: start;
}

.user-info {
  min-width: 0;
}

.level-select {
  width: 100%;
}

.confirm-card,
.create-card {
  width: min(560px, 94vw);
  border-radius: 18px;
}

.dialog-body {
  max-height: 72vh;
  overflow-y: auto;
}

.break-text {
  overflow-wrap: anywhere;
}

@media (max-width: 599px) {
  .user-row {
    grid-template-columns: 44px minmax(0, 1fr);
    gap: 12px;
  }

  .level-select {
    grid-column: 1 / -1;
    margin-top: 4px;
  }
}
</style>
