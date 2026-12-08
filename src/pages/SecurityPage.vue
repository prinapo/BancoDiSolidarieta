<template>
  <q-page class="q-pa-md">
    <div class="row items-center q-gutter-sm q-mb-md">
      <q-icon name="shield" color="primary" size="28px" />
      <div class="text-h5 text-weight-bold text-primary">Sicurezza e accesso</div>
    </div>

    <q-card flat bordered class="banco-surface q-pa-md" style="max-width: 760px">
      <div class="text-subtitle1 text-weight-medium">Accesso con impronta / Face ID</div>
      <p class="text-body2 text-ink q-mt-sm">
        Registra questo dispositivo per entrare senza digitare la password. La passkey resta
        sul dispositivo e viene sbloccata con l'impronta o il riconoscimento del volto.
      </p>

      <q-banner v-if="!supported" class="banco-warning-banner q-mb-md" dense>
        Questo browser o dispositivo non supporta le passkey. Usa un browser aggiornato su un
        dispositivo con impronta o Face ID, e apri l'app in HTTPS.
      </q-banner>

      <q-banner v-if="auth.error" class="banco-error-banner q-mb-md" dense>
        {{ auth.error }}
      </q-banner>
      <q-banner v-if="message" class="bg-primary-soft text-primary q-mb-md" dense>
        {{ message }}
      </q-banner>

      <form class="row q-col-gutter-sm items-end" @submit.prevent="register">
        <div class="col-12 col-sm-8">
          <q-input
            v-model="label"
            label="Nome del dispositivo (facoltativo)"
            outlined
            dense
            maxlength="60"
            :disable="!supported || auth.passkeyLoading"
            hint="Es. iPhone di Anna, PC ufficio"
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-btn
            type="submit"
            color="primary"
            icon="fingerprint"
            label="Registra dispositivo"
            class="full-width"
            :loading="auth.passkeyLoading"
            :disable="!supported"
          />
        </div>
      </form>

      <q-separator class="q-my-lg" />

      <div class="row items-center justify-between q-mb-sm">
        <div class="text-subtitle2">Dispositivi registrati</div>
        <q-btn flat dense round icon="refresh" aria-label="Aggiorna elenco" @click="load" />
      </div>

      <q-banner v-if="loadError" class="banco-error-banner q-mb-sm" dense>
        {{ loadError }}
      </q-banner>

      <div v-if="loading" class="row justify-center q-py-md">
        <q-spinner color="primary" />
      </div>
      <div v-else-if="devices.length === 0" class="text-body2 text-muted q-py-sm">
        Nessun dispositivo registrato. Registra questo dispositivo per usare l'impronta.
      </div>
      <q-list v-else separator>
        <q-item v-for="device in devices" :key="device.id">
          <q-item-section avatar>
            <q-icon name="devices" color="primary" />
          </q-item-section>
          <q-item-section>
            <q-item-label>{{ device.label }}</q-item-label>
            <q-item-label caption>
              Aggiunto {{ formatDate(device.createdAt) }}
              <span v-if="device.lastUsedAt"> · Ultimo uso {{ formatDate(device.lastUsedAt) }}</span>
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-btn
              flat
              dense
              color="negative"
              icon="delete"
              label="Rimuovi"
              :loading="removing === device.id"
              @click="remove(device)"
            />
          </q-item-section>
        </q-item>
      </q-list>

      <q-separator class="q-my-lg" />
      <div class="text-caption text-muted">
        Se perdi il dispositivo puoi sempre entrare con email e password. Per rimuovere una
        passkey da un dispositivo smarrito, chiedi all'amministratore.
      </div>
    </q-card>
  </q-page>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useAuthStore } from 'src/stores/auth'
import { formatDate } from 'src/utils/format'
import { apiErrorMessage } from 'src/utils/staff'
import { isPasskeySupported } from 'src/utils/webauthn'

const auth = useAuthStore()
const supported = isPasskeySupported()

const label = ref('')
const devices = ref([])
const loading = ref(false)
const removing = ref(null)
const message = ref('')
const loadError = ref('')

async function load() {
  if (!supported) return
  loading.value = true
  loadError.value = ''
  try {
    devices.value = await auth.loadPasskeys()
  } catch (error) {
    loadError.value = apiErrorMessage(error, 'Impossibile leggere i dispositivi registrati.')
  } finally {
    loading.value = false
  }
}

async function register() {
  message.value = ''
  auth.error = null
  try {
    await auth.registerPasskey(label.value)
    label.value = ''
    message.value = 'Dispositivo registrato. Ora puoi accedere con l’impronta.'
    await load()
  } catch (error) {
    auth.error = auth.error || apiErrorMessage(error, 'Registrazione della passkey non riuscita.')
  }
}

async function remove(device) {
  removing.value = device.id
  message.value = ''
  auth.error = null
  try {
    await auth.removePasskey(device.id)
    message.value = 'Dispositivo rimosso.'
    await load()
  } catch (error) {
    auth.error = apiErrorMessage(error, 'Impossibile rimuovere il dispositivo.')
  } finally {
    removing.value = null
  }
}

onMounted(load)
</script>
