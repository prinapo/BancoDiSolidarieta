<template>
  <div class="fullscreen flex flex-center bg-grey-1">
    <q-card class="banco-card q-pa-lg" style="width: min(420px, 92vw)">
      <div class="text-h5 text-weight-bold text-teal-9 q-mb-xs">BancoDiSolidarieta</div>
      <div class="text-body2 text-grey-7 q-mb-lg">Accesso staff</div>

      <q-form @submit.prevent="submit">
        <q-input v-model="email" label="Email" type="email" outlined autofocus />
        <q-input v-model="password" label="Password" type="password" outlined class="q-mt-md" />
        <q-banner v-if="auth.error" class="bg-red-1 text-red-9 q-mt-md" dense>
          {{ auth.error }}
        </q-banner>
        <q-btn
          type="submit"
          label="Entra"
          color="teal-9"
          class="full-width q-mt-lg"
          size="lg"
          :loading="auth.loading"
        />
      </q-form>

      <q-separator class="q-my-lg" />
      <q-btn flat color="teal-9" label="Vai al calendario prenotazioni" to="/prenota" class="full-width" />
    </q-card>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from 'src/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const email = ref('admin@example.org')
const password = ref('')

async function submit() {
  try {
    await auth.login(email.value, password.value)
    router.push(route.query.redirect || '/dashboard')
  } catch {
    // error already in store
  }
}
</script>
