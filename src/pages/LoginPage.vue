<template>
  <div class="fullscreen flex flex-center bg-surface-alt">
    <q-card class="banco-card q-pa-lg" style="width: min(420px, 92vw)">
      <div class="text-h5 text-weight-bold text-primary q-mb-xs">{{ bankInfo.bankName }}</div>
      <div class="text-body2 text-muted q-mb-lg">Accesso staff</div>

      <q-form @submit.prevent="submit">
        <q-input v-model="email" label="Email" type="email" outlined autofocus />
        <q-input v-model="password" label="Password" type="password" outlined class="q-mt-md" />
        <q-banner v-if="auth.error" class="banco-error-banner q-mt-md" dense>
          {{ auth.error }}
        </q-banner>
        <q-btn
          type="submit"
          label="Entra"
          color="primary"
          class="full-width q-mt-lg"
          size="lg"
          :loading="auth.loading"
        />
      </q-form>

      <q-separator class="q-my-lg" />
      <div class="text-caption text-muted q-mb-sm">Accesso rapido</div>
      <q-btn
        outline
        color="primary"
        icon="fingerprint"
        label="Accedi con impronta / Face ID"
        class="full-width"
        :loading="auth.passkeyLoading"
        :disable="!passkeySupported"
        @click="loginWithPasskey"
      />
      <div v-if="!passkeySupported" class="text-caption text-muted q-mt-xs">
        Questo browser o dispositivo non supporta le passkey.
      </div>

      <q-separator class="q-my-lg" />
      <q-btn flat color="primary" label="Vai al calendario prenotazioni" to="/prenota" class="full-width" />
    </q-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from 'src/stores/auth'
import { useBankInfoStore } from 'src/stores/bankInfo'
import { apiErrorMessage } from 'src/utils/staff'
import { isPasskeySupported } from 'src/utils/webauthn'

const auth = useAuthStore()
const bankInfo = useBankInfoStore()
const router = useRouter()
const route = useRoute()
const LAST_EMAIL_KEY = 'banco_last_email'
const email = ref(localStorage.getItem(LAST_EMAIL_KEY) || '')
const password = ref('')
const passkeySupported = isPasskeySupported()

onMounted(() => {
  bankInfo.load()
})

function rememberEmail(value) {
  localStorage.setItem(LAST_EMAIL_KEY, value.trim().toLowerCase())
}

async function submit() {
  try {
    await auth.login(email.value, password.value)
    rememberEmail(email.value)
    router.push(
      auth.mustChangePassword ? '/cambia-password' : route.query.redirect || auth.homeRoute
    )
  } catch (error) {
    auth.error = auth.error || apiErrorMessage(error, 'Accesso non riuscito.')
  }
}

async function loginWithPasskey() {
  if (!email.value) {
    auth.error = 'Inserisci l’email dell’account per usare la passkey.'
    return
  }
  try {
    await auth.loginWithPasskey(email.value.trim().toLowerCase())
    rememberEmail(email.value)
    router.push(
      auth.mustChangePassword ? '/cambia-password' : route.query.redirect || auth.homeRoute
    )
  } catch (error) {
    auth.error = auth.error || apiErrorMessage(error, 'Accesso non riuscito.')
  }
}
</script>
