<template>
  <div class="public-booking">
    <header class="banco-hero public-hero q-px-md q-py-lg">
      <div class="public-container">
        <div class="row items-center no-wrap">
          <div class="hero-icon q-mr-md" aria-hidden="true">
            <q-icon name="volunteer_activism" size="30px" />
          </div>
          <div class="col">
            <h1 class="text-h5 text-weight-bold q-my-none">BancoDiSolidarieta</h1>
            <p class="text-subtitle1 q-mb-none">Prenota il ritiro del pacco</p>
          </div>
        </div>
        <p class="public-hero__text text-body2 q-mt-md q-mb-none">
          Scegli uno degli appuntamenti disponibili nei prossimi 10 giorni. Il link è
          unico per tutti e non contiene dati personali.
        </p>
      </div>
    </header>

    <main class="public-container q-px-md q-py-md q-pb-xl">
      <q-banner class="bg-amber-1 text-brown-10 q-mb-md" rounded role="status">
        <template #avatar>
          <q-icon name="science" aria-hidden="true" />
        </template>
        <div class="text-body2 text-weight-bold">Prototipo con dati dimostrativi</div>
        <div class="text-caption">
          Le prenotazioni mostrate non sono reali finché il banco non attiva il servizio.
        </div>
      </q-banner>

      <q-banner
        v-if="store.error"
        class="bg-red-1 text-red-10 q-mb-md"
        rounded
        role="alert"
      >
        <template #avatar>
          <q-icon name="cloud_off" aria-hidden="true" />
        </template>
        <div class="text-body2 text-weight-bold">
          Non riusciamo a caricare gli appuntamenti
        </div>
        <div class="text-body2">{{ store.error }}</div>
        <template #action>
          <q-btn
            outline
            no-caps
            color="red-10"
            label="Riprova"
            icon="refresh"
            :loading="store.loadingSlots"
            @click="reload"
          />
        </template>
      </q-banner>

      <q-banner
        v-if="store.successMessage"
        ref="successBanner"
        class="bg-teal-1 text-teal-10 q-mb-md"
        rounded
        role="status"
        tabindex="-1"
      >
        <template #avatar>
          <q-icon name="check_circle" aria-hidden="true" />
        </template>
        <div class="text-body1 text-weight-medium">{{ store.successMessage }}</div>
        <template #action>
          <q-btn
            flat
            round
            dense
            icon="close"
            aria-label="Chiudi messaggio"
            @click="store.clearSuccess"
          />
        </template>
      </q-banner>

      <q-card
        v-if="store.existingBooking"
        class="banco-card active-booking q-pa-md q-mb-md"
        aria-labelledby="active-booking-title"
      >
        <div class="row items-start no-wrap q-mb-sm">
          <q-icon
            name="event_available"
            color="teal-9"
            size="27px"
            class="q-mr-sm q-mt-xs"
            aria-hidden="true"
          />
          <div class="col">
            <h2 id="active-booking-title" class="text-h6 text-teal-10 q-my-none">
              La tua prenotazione
            </h2>
            <p class="text-caption text-grey-7 q-mb-none">
              Puoi averne una sola attiva per volta.
            </p>
          </div>
          <q-badge color="teal-9" label="Attiva" />
        </div>

        <dl class="summary-list">
          <div class="summary-row">
            <dt>Giorno</dt>
            <dd>{{ activeBookingDayLabel || '—' }}</dd>
          </div>
          <div class="summary-row">
            <dt>Ora</dt>
            <dd>{{ store.existingBooking.time || '—' }}</dd>
          </div>
          <div class="summary-row">
            <dt>Assistito</dt>
            <dd>{{ activeBookingAssistitoLabel || '—' }}</dd>
          </div>
        </dl>

        <q-btn
          outline
          no-caps
          color="negative"
          icon="event_busy"
          label="Annulla prenotazione"
          class="full-width q-mt-md public-action"
          @click="openCancel"
        />
      </q-card>

      <q-card
        v-if="!store.email"
        ref="emailCard"
        class="banco-card email-card q-pa-md q-mb-md"
        aria-labelledby="email-title"
      >
        <div class="row items-center no-wrap">
          <q-icon
            name="mark_email_unread"
            color="teal-9"
            size="28px"
            class="q-mr-sm"
            aria-hidden="true"
          />
          <div>
            <h2 id="email-title" class="text-h6 text-teal-10 q-my-none">
              Inizia da qui
            </h2>
            <p class="text-body1 text-grey-8 q-mb-none">
              La prima volta inserisci la tua email
            </p>
          </div>
        </div>

        <q-form class="q-mt-md" @submit.prevent="submitEmail">
          <q-input
            ref="emailInput"
            v-model="emailDraft"
            type="email"
            label="La tua email"
            placeholder="nome@esempio.it"
            autocomplete="email"
            inputmode="email"
            outlined
            color="teal-9"
            :error="Boolean(emailError)"
            :error-message="emailError"
            :disable="submittingEmail"
            @update:model-value="emailError = ''"
          >
            <template #prepend>
              <q-icon name="mail" aria-hidden="true" />
            </template>
          </q-input>

          <q-btn
            type="submit"
            unelevated
            no-caps
            color="teal-9"
            label="Continua"
            icon-right="arrow_forward"
            class="full-width q-mt-md public-action"
            :loading="submittingEmail"
            :disable="submittingEmail"
          />
        </q-form>

        <p class="text-caption text-grey-7 q-mt-md q-mb-none">
          Usiamo l'email solo per riconoscere la tua prenotazione. Non mostriamo nomi di
          altri assistiti o volontari.
        </p>
      </q-card>

      <q-card
        v-else
        class="banco-card identity-card q-pa-md q-mb-md"
        aria-labelledby="identity-title"
      >
        <div class="row items-center no-wrap">
          <q-icon
            name="mark_email_read"
            color="teal-9"
            size="27px"
            class="q-mr-sm"
            aria-hidden="true"
          />
          <div class="col">
            <h2 id="identity-title" class="text-caption text-grey-7 q-my-none">
              Stai prenotando come
            </h2>
            <div class="text-body1 text-weight-medium break-email">
              {{ store.email }}
            </div>
            <div v-if="store.volunteer" class="text-caption text-teal-9 q-mt-xs">
              <q-icon name="verified" size="14px" aria-hidden="true" />
              Email riconosciuta
              <span v-if="store.volunteer.stato === 'da_verificare'">
                · da verificare da parte del banco
              </span>
            </div>
            <div
              v-else-if="store.loadingSlots"
              class="text-caption text-grey-7 q-mt-xs"
            >
              <q-spinner-dots size="14px" class="q-mr-xs" aria-hidden="true" />
              Verifica dell'email in corso…
            </div>
            <div v-else class="text-caption text-brown-10 q-mt-xs">
              Email non ancora registrata: inserisci il codice assistito.
            </div>
          </div>
          <q-btn
            flat
            no-caps
            color="teal-9"
            label="Cambia"
            aria-label="Cambia email"
            @click="changeEmail"
          />
        </div>
      </q-card>

      <q-card
        v-if="store.email && (!store.loadingSlots || store.volunteer)"
        class="banco-card assistito-card q-pa-md q-mb-md"
        aria-labelledby="assistito-title"
      >
        <h2 id="assistito-title" class="text-h6 text-teal-10 q-my-none">
          Chi ritira
        </h2>
        <p class="text-caption text-grey-7 q-mb-md">
          Seleziona l'assistito per cui stai prenotando.
        </p>

        <template v-if="hasAssignedAssistiti">
          <q-select
            ref="assistitoSelect"
            v-model="selectedCode"
            :options="assistitoOptions"
            option-label="label"
            option-value="value"
            emit-value
            map-options
            label="Assistito assegnato"
            outlined
            color="teal-9"
            :error="Boolean(assistitoError)"
            :error-message="assistitoError"
            @update:model-value="assistitoError = ''"
          >
            <template #prepend>
              <q-icon name="family_restroom" aria-hidden="true" />
            </template>
          </q-select>
          <p class="text-caption text-grey-7 q-mt-sm q-mb-none">
            Vedrai solo gli assistiti a te assegnati.
          </p>
        </template>

        <template v-else>
          <q-input
            ref="assistitoInput"
            v-model="manualCode"
            label="Codice assistito"
            placeholder="es. FAM-001"
            outlined
            color="teal-9"
            maxlength="32"
            autocomplete="off"
            autocapitalize="characters"
            :error="Boolean(assistitoError)"
            :error-message="assistitoError"
            @update:model-value="assistitoError = ''"
          >
            <template #prepend>
              <q-icon name="badge" aria-hidden="true" />
            </template>
          </q-input>
          <p class="text-caption text-grey-7 q-mt-sm q-mb-none">
            Lo trovi sul modulo del banco. Se non lo conosci, contatta i volontari.
          </p>
        </template>
      </q-card>

      <BookingDayPicker
        v-if="store.days.length || store.loadingSlots || !store.error"
        :days="store.days"
        :selected-date="selectedDate"
        :loading="store.loadingSlots"
        @select="selectDay"
        @refresh="reload"
      />

      <BookingSlotPicker
        v-if="selectedDay"
        :day="selectedDay"
        :current-booking="store.existingBooking"
        :loading="store.loadingSlots"
        @select="openConfirm"
      />

      <footer class="public-footer text-center text-caption text-grey-7 q-mt-lg">
        <p class="q-mb-xs">
          Per assistenza contatta i volontari del banco.
        </p>
        <p class="q-mb-none">
          Questa pagina mostra solo la tua prenotazione: i nomi degli altri assistiti
          non sono visibili.
        </p>
      </footer>
    </main>

    <BookingConfirmDialog
      v-model="confirmOpen"
      :day-label="selectedDayLabel"
      :slot="pendingSlot"
      :assistito="selectedAssistito"
      :existing-booking="store.existingBooking"
      :loading="store.submitting"
      :error="store.actionError"
      @confirm="confirmBooking"
    />

    <BookingCancelDialog
      v-model="cancelOpen"
      :booking="store.existingBooking"
      :loading="store.cancelling"
      :error="store.actionError"
      @confirm="confirmCancel"
    />
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { Notify } from 'quasar'
import { usePublicBookingStore } from 'src/stores/publicBooking'
import BookingDayPicker from 'src/components/Public/BookingDayPicker.vue'
import BookingSlotPicker from 'src/components/Public/BookingSlotPicker.vue'
import BookingConfirmDialog from 'src/components/Public/BookingConfirmDialog.vue'
import BookingCancelDialog from 'src/components/Public/BookingCancelDialog.vue'
import {
  assistitoLabel,
  availableSlotCount,
  dayLabel,
  formatDateLabel,
  isSlotAvailable
} from 'src/components/Public/publicBookingUtils'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const store = usePublicBookingStore()

const emailDraft = ref(store.email)
const emailError = ref('')
const submittingEmail = ref(false)
const emailInput = ref(null)
const emailCard = ref(null)

const selectedDate = ref('')
const selectedCode = ref('')
const manualCode = ref('')
const assistitoError = ref('')
const assistitoSelect = ref(null)
const assistitoInput = ref(null)

const pendingSlot = ref(null)
const confirmOpen = ref(false)
const cancelOpen = ref(false)
const successBanner = ref(null)

const selectedDay = computed(
  () => store.days.find((day) => day.date === selectedDate.value) || null
)

const selectedDayLabel = computed(() =>
  selectedDay.value ? dayLabel(selectedDay.value) : ''
)

const hasAssignedAssistiti = computed(
  () => (store.volunteer?.assistiti || []).length > 0
)

const assistitoOptions = computed(() =>
  (store.volunteer?.assistiti || [])
    .filter((assistito) => assistito?.codice)
    .map((assistito) => ({
      label: assistitoLabel(assistito),
      value: assistito.codice
    }))
)

const selectedAssistito = computed(() => {
  if (hasAssignedAssistiti.value) {
    return (
      (store.volunteer?.assistiti || []).find(
        (assistito) => assistito.codice === selectedCode.value
      ) || null
    )
  }

  const code = manualCode.value.trim().toUpperCase()
  return code ? { codice: code, nome_referente: null } : null
})

const activeBookingDayLabel = computed(() => {
  const booking = store.existingBooking
  if (!booking) return ''
  const day = store.days.find((item) => item.date === booking.date)
  return day ? dayLabel(day) : formatDateLabel(booking.date)
})

const activeBookingAssistitoLabel = computed(() =>
  assistitoLabel(store.existingBooking?.assistito)
)

function ensureSelectedDate() {
  if (!store.days.length) {
    selectedDate.value = ''
    return
  }

  if (selectedDate.value && store.days.some((day) => day.date === selectedDate.value)) {
    return
  }

  const bookingDate = store.existingBooking?.date
  if (bookingDate && store.days.some((day) => day.date === bookingDate)) {
    selectedDate.value = bookingDate
    return
  }

  const firstAvailableDay = store.days.find((day) => availableSlotCount(day) > 0)
  selectedDate.value = (firstAvailableDay || store.days[0]).date
}

function syncAssistitoSelection() {
  const assistiti = store.volunteer?.assistiti || []
  const bookingCode = store.existingBooking?.assistito?.codice || ''
  assistitoError.value = ''

  if (assistiti.length) {
    manualCode.value = ''
    if (!assistiti.some((assistito) => assistito.codice === selectedCode.value)) {
      const preferred =
        assistiti.find((assistito) => assistito.codice === bookingCode) || assistiti[0]
      selectedCode.value = preferred?.codice || ''
    }
    return
  }

  selectedCode.value = ''
  if (!manualCode.value && bookingCode) manualCode.value = bookingCode
}

async function refreshSlots({ syncSelection = true } = {}) {
  const result = await store.loadSlots()

  if (result.ok) {
    ensureSelectedDate()
    if (syncSelection) syncAssistitoSelection()
  }

  return result
}

async function focusSuccess() {
  await nextTick()
  const element = successBanner.value?.$el
  if (!element) return
  element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  element.focus?.()
}

async function submitEmail() {
  if (submittingEmail.value) return

  const value = emailDraft.value.trim()
  emailError.value = ''

  if (!value) {
    emailError.value = 'Inserisci la tua email.'
    emailInput.value?.focus()
    return
  }

  if (!EMAIL_PATTERN.test(value)) {
    emailError.value = 'Inserisci un indirizzo email valido.'
    emailInput.value?.focus()
    return
  }

  submittingEmail.value = true
  store.setEmail(value)
  store.clearSuccess()
  store.clearActionError()
  selectedDate.value = ''
  selectedCode.value = ''
  manualCode.value = ''
  assistitoError.value = ''

  try {
    const result = await refreshSlots({ syncSelection: true })
    if (result.ok) {
      Notify.create({
        type: store.volunteer ? 'positive' : 'info',
        message: store.volunteer
          ? 'Email riconosciuta. Scegli giorno e orario.'
          : 'Email non ancora registrata: indica il codice assistito per prenotare.',
        icon: store.volunteer ? 'verified' : 'info',
        timeout: 3500
      })
    }
  } finally {
    submittingEmail.value = false
  }
}

async function changeEmail() {
  store.forgetEmail()
  store.clearSuccess()
  emailDraft.value = ''
  selectedDate.value = ''
  selectedCode.value = ''
  manualCode.value = ''
  assistitoError.value = ''

  await nextTick()
  emailInput.value?.focus()
  await refreshSlots({ syncSelection: true })
}

async function reload() {
  await refreshSlots({ syncSelection: true })
}

function selectDay(day) {
  selectedDate.value = day.date
}

async function openConfirm(slot) {
  if (!isSlotAvailable(slot)) return

  if (!store.email) {
    Notify.create({
      type: 'warning',
      message: 'Inserisci prima la tua email per prenotare.',
      icon: 'mail',
      timeout: 3000
    })
    await nextTick()
    emailCard.value?.$el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    emailInput.value?.focus()
    return
  }

  if (!selectedAssistito.value) {
    assistitoError.value = hasAssignedAssistiti.value
      ? 'Seleziona l’assistito.'
      : 'Inserisci il codice assistito.'

    Notify.create({
      type: 'warning',
      message: assistitoError.value,
      icon: 'badge',
      timeout: 3000
    })

    await nextTick()
    if (hasAssignedAssistiti.value) assistitoSelect.value?.focus()
    else assistitoInput.value?.focus()
    return
  }

  store.clearActionError()
  pendingSlot.value = slot
  confirmOpen.value = true
}

async function confirmBooking() {
  if (store.submitting) return
  if (!pendingSlot.value || !selectedAssistito.value || !selectedDay.value) return

  const result = await store.book({
    codiceAssistito: selectedAssistito.value.codice,
    date: selectedDay.value.date,
    time: pendingSlot.value.time
  })

  if (result.ok) {
    confirmOpen.value = false
    ensureSelectedDate()
    syncAssistitoSelection()
    await focusSuccess()
  }
}

function openCancel() {
  store.clearActionError()
  cancelOpen.value = true
}

async function confirmCancel() {
  if (store.cancelling) return
  const result = await store.cancel()
  if (result.ok) {
    cancelOpen.value = false
    await focusSuccess()
  }
}

onMounted(async () => {
  emailDraft.value = store.email
  await refreshSlots({ syncSelection: true })
})
</script>

<style scoped>
.public-booking {
  min-height: 100vh;
  background: var(--banco-bg);
}

.public-container {
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
}

.public-hero {
  background: linear-gradient(135deg, #115e59, #0f766e);
  border-radius: 0 0 28px 28px;
  box-shadow: 0 10px 30px rgba(15, 118, 110, 0.16);
}

.hero-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  flex: 0 0 52px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.18);
}

.public-hero__text {
  max-width: 640px;
  opacity: 0.94;
}

.email-card {
  border: 1px solid #99f6e4;
  box-shadow: 0 12px 30px rgba(15, 118, 110, 0.13);
}

.identity-card,
.assistito-card,
.active-booking {
  border: 1px solid #e5e7eb;
}

.break-email {
  overflow-wrap: anywhere;
}

.summary-list {
  display: grid;
  gap: 8px;
  margin: 0;
}

.summary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 12px;
  background: #f0fdfa;
  border-radius: 10px;
}

.summary-row dt {
  color: #4b5563;
  font-size: 0.82rem;
}

.summary-row dd {
  margin: 0;
  font-weight: 700;
  text-align: right;
  overflow-wrap: anywhere;
}

.public-action {
  min-height: 52px;
  font-size: 1rem;
}

.public-footer {
  max-width: 620px;
  margin-right: auto;
  margin-left: auto;
  line-height: 1.5;
}

.public-booking :deep(.q-field--focused .q-field__control) {
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.18);
}

.public-booking :deep(.q-banner__actions) {
  flex-wrap: wrap;
  gap: 6px;
}

@media (max-width: 599px) {
  .public-hero {
    padding-top: 24px;
    padding-bottom: 24px;
    border-radius: 0 0 22px 22px;
  }

  .hero-icon {
    width: 44px;
    height: 44px;
    flex-basis: 44px;
    border-radius: 13px;
  }

  .summary-row {
    flex-direction: column;
    gap: 2px;
  }

  .summary-row dd {
    text-align: left;
  }
}
</style>
