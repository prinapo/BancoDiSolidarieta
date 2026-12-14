<template>
  <div class="fullscreen flex flex-center bg-surface-alt q-pa-md">
    <q-card class="banco-card q-pa-lg change-card">
      <div class="text-h5 text-weight-bold text-primary q-mb-xs">Cambia password</div>
      <div class="text-body2 text-muted q-mb-lg">
        Per sicurezza devi impostare una nuova password prima di continuare.
      </div>

      <q-form @submit.prevent="submit">
        <q-input
          v-model="currentPassword"
          label="Password attuale"
          type="password"
          outlined
          autofocus
          autocomplete="current-password"
        />
        <q-input
          v-model="newPassword"
          label="Nuova password"
          type="password"
          outlined
          class="q-mt-md"
          autocomplete="new-password"
          hint="Almeno 8 caratteri e una maiuscola."
        />
        <q-input
          v-model="confirmPassword"
          label="Conferma nuova password"
          type="password"
          outlined
          class="q-mt-md"
          autocomplete="new-password"
        />

        <q-banner v-if="error" class="banco-error-banner q-mt-md" rounded role="alert">
          {{ error }}
        </q-banner>

        <q-btn
          type="submit"
          unelevated
          no-caps
          color="primary"
          label="Aggiorna password"
          icon="lock_reset"
          class="full-width q-mt-lg"
          size="lg"
          :loading="saving"
        />
      </q-form>

      <q-separator class="q-my-lg" />
      <div class="row items-center justify-between">
        <span class="text-caption text-muted">{{ auth.displayName }}</span>
        <q-btn flat no-caps color="primary" label="Esci" icon="logout" @click="logout" />
      </div>
    </q-card>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Notify } from 'quasar'
import { useRouter } from 'vue-router'
import { useAuthStore } from 'src/stores/auth'
import { validatePassword } from 'src/utils/password'
import { apiErrorMessage } from 'src/utils/staff'

const auth = useAuthStore()
const router = useRouter()

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const saving = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (!currentPassword.value) {
    error.value = 'Inserisci la password attuale.'
    return
  }
  const passwordError = validatePassword(newPassword.value)
  if (passwordError) {
    error.value = passwordError
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    error.value = 'Le due nuove password non coincidono.'
    return
  }

  saving.value = true
  try {
    await auth.changePassword(currentPassword.value, newPassword.value)
    Notify.create({ type: 'positive', message: 'Password aggiornata.' })
    router.replace(auth.homeRoute)
  } catch (err) {
    error.value = apiErrorMessage(err, 'Impossibile aggiornare la password.')
  } finally {
    saving.value = false
  }
}

async function logout() {
  await auth.logout()
  router.push('/login')
}
</script>

<style scoped>
.change-card {
  width: min(440px, 94vw);
  border-radius: 18px;
}
</style>
