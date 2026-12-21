<template>
  <div class="public-booking">
    <header class="banco-hero public-hero">
      <div class="public-container public-hero__inner">
        <div class="row items-center no-wrap">
          <div class="public-hero__icon q-mr-sm" aria-hidden="true">
            <q-icon name="volunteer_activism" size="24px" />
          </div>
          <div class="col public-hero__heading">
            <h1 class="public-hero__title q-my-none">
              Banco di Solidarietà
            </h1>
            <p class="public-hero__subtitle q-mb-none">
              Prenota il ritiro del pacco
            </p>
          </div>
          <q-btn
            v-if="showStaffAccess"
            flat
            round
            :icon="staffAccessIcon"
            :to="staffAccessTo"
            :aria-label="staffAccessLabel"
            class="public-hero__action"
          />
        </div>
        <p class="public-hero__text q-mt-sm q-mb-none">
          Scegli un giorno dal calendario. Le prenotazioni dei ritiri sono aperte nei
          prossimi 10 giorni; gli eventi si possono prenotare dal loro giorno.
        </p>
      </div>
    </header>

    <main class="public-container public-main">
      <q-banner
        v-if="auth.isAuthenticated && auth.isVolunteer"
        class="bg-primary-soft text-primary-strong q-mb-md"
        rounded
        role="status"
      >
        <template #avatar>
          <q-icon name="info" aria-hidden="true" />
        </template>
        <div class="public-body text-weight-medium">
          Accesso volontario: prenota dal link pubblico.
        </div>
        <template #action>
          <q-btn
            outline
            no-caps
            color="primary"
            label="Esci"
            icon="logout"
            class="text-primary-strong"
            :loading="loggingOut"
            @click="logoutVolunteer"
          />
        </template>
      </q-banner>

      <q-banner
        v-if="isDemoEnvironment"
        class="banco-info-banner q-mb-md"
        rounded
        role="status"
      >
        <template #avatar>
          <q-icon name="science" aria-hidden="true" />
        </template>
        <div class="public-body text-weight-bold">Prototipo con dati dimostrativi</div>
        <div class="public-meta">
          Le prenotazioni mostrate non sono reali finché il banco non attiva il servizio.
        </div>
      </q-banner>

      <q-banner
        v-if="store.error"
        class="banco-error-banner q-mb-md"
        rounded
        role="alert"
      >
        <template #avatar>
          <q-icon name="cloud_off" aria-hidden="true" />
        </template>
        <div class="public-body text-weight-bold">
          Non riusciamo a caricare gli appuntamenti
        </div>
        <div class="public-body">{{ store.error }}</div>
        <template #action>
          <q-btn
            outline
            no-caps
            color="negative"
            label="Riprova"
            icon="refresh"
            :loading="store.loadingSlots"
            @click="reload"
          />
        </template>
      </q-banner>

      <q-banner
        v-if="store.actionError && !confirmOpen && !cancelOpen"
        class="banco-error-banner q-mb-md"
        rounded
        role="alert"
      >
        <template #avatar>
          <q-icon name="error_outline" aria-hidden="true" />
        </template>
        <div class="public-body">{{ store.actionError }}</div>
      </q-banner>

      <q-banner
        v-if="store.successMessage"
        ref="successBanner"
        class="banco-success-banner q-mb-md"
        rounded
        role="status"
        tabindex="-1"
      >
        <template #avatar>
          <q-icon name="check_circle" aria-hidden="true" />
        </template>
        <div class="public-large text-weight-medium">{{ store.successMessage }}</div>
        <template #action>
          <q-btn
            flat
            round
            icon="close"
            aria-label="Chiudi messaggio"
            class="banco-touch-target text-positive-strong"
            @click="store.clearSuccess"
          />
        </template>
      </q-banner>

      <q-card
        v-if="store.existingBooking"
        class="banco-card public-card public-section active-booking"
        aria-labelledby="active-booking-title"
      >
        <div class="row items-start no-wrap q-mb-md">
          <q-icon
            name="event_available"
            size="28px"
            class="text-primary-strong q-mr-sm"
            aria-hidden="true"
          />
          <div class="col" style="min-width: 0">
            <h2 id="active-booking-title" class="public-section-title">
              La tua prenotazione
            </h2>
            <p class="public-meta q-mb-none">
              Puoi averne una sola attiva per volta.
            </p>
          </div>
          <q-badge
            rounded
            class="bg-positive-soft text-positive-strong public-status-badge"
          >
            <q-icon name="check_circle" size="14px" aria-hidden="true" />
            <span>Attiva</span>
          </q-badge>
        </div>

        <dl class="public-summary-list">
          <div class="public-summary-row">
            <dt>Giorno</dt>
            <dd>{{ activeBookingDayLabel || '—' }}</dd>
          </div>
          <div class="public-summary-row">
            <dt>Ora</dt>
            <dd>{{ store.existingBooking.time || '—' }}</dd>
          </div>
          <div class="public-summary-row">
            <dt>{{ activeBookingFamiglie.length > 1 ? 'Famiglie' : 'Famiglia' }}</dt>
            <dd>
              <template v-if="activeBookingFamiglie.length">
                <div
                  v-for="(famiglia, index) in activeBookingFamiglie"
                  :key="famiglia.id || famiglia.codice || index"
                >
                  {{ assistitoLabel(famiglia) || 'Famiglia da associare al ritiro' }}
                </div>
              </template>
              <template v-else>Famiglia da associare al ritiro</template>
            </dd>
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
        class="banco-card public-card public-section email-card"
        aria-labelledby="email-title"
      >
        <div class="row items-center no-wrap">
          <q-icon
            name="mark_email_unread"
            size="28px"
            class="text-primary-strong q-mr-sm"
            aria-hidden="true"
          />
          <div class="col" style="min-width: 0">
            <h2 id="email-title" class="public-section-title">
              Inizia da qui
            </h2>
            <p class="public-large q-mt-xs q-mb-none">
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
            color="primary"
            class="public-field"
            :error="Boolean(emailError)"
            :error-message="emailError"
            :disable="submittingEmail"
            @update:model-value="emailError = ''"
          >
            <template #prepend>
              <q-icon name="mail" class="text-muted" aria-hidden="true" />
            </template>
          </q-input>

          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            label="Continua"
            icon-right="arrow_forward"
            class="full-width q-mt-md public-action"
            :loading="submittingEmail"
            :disable="submittingEmail"
          />
        </q-form>
      </q-card>

      <q-card
        v-else
        class="banco-card public-card public-section identity-card"
        aria-labelledby="identity-title"
      >
        <div class="row items-center no-wrap q-gutter-x-sm">
          <q-icon
            name="mark_email_read"
            size="24px"
            class="text-primary-strong"
            aria-hidden="true"
          />
          <h2 id="identity-title" class="col public-meta q-my-none">
            Stai prenotando come
          </h2>
          <q-btn
            flat
            no-caps
            color="primary"
            label="Cambia"
            aria-label="Cambia email"
            class="text-primary-strong identity-change"
            @click="changeEmail"
          />
        </div>
        <div class="identity-email public-large text-weight-bold break-email q-mt-xs">
          {{ store.email }}
        </div>
        <div
          v-if="store.volunteer"
          class="public-meta public-inline-status text-primary-strong q-mt-sm"
        >
          <q-icon name="verified" size="18px" aria-hidden="true" />
          <span>
            Email riconosciuta
            <span v-if="store.volunteer.stato === 'da_verificare'">
              · da verificare da parte del banco
            </span>
          </span>
        </div>
        <div
          v-else-if="store.loadingSlots"
          class="public-meta public-inline-status q-mt-sm"
        >
          <q-spinner-dots size="16px" aria-hidden="true" />
          <span>Verifica dell'email in corso…</span>
        </div>
        <div
          v-else
          class="public-meta public-inline-status text-warning-strong q-mt-sm"
        >
          <q-icon name="info" size="18px" aria-hidden="true" />
          <span>
            Email non ancora registrata: puoi prenotare lo stesso. Se conosci il codice famiglia, inseriscilo.
          </span>
        </div>
      </q-card>

      <q-card
        v-if="store.email && (!store.loadingSlots || store.volunteer)"
        class="banco-card public-card public-section assistito-card"
        aria-labelledby="assistito-title"
      >
        <h2 id="assistito-title" class="public-section-title">
          Chi ritira
        </h2>
        <p class="public-meta q-mt-xs q-mb-md">
          {{ hasAssignedAssistiti
            ? 'Le famiglie sono già selezionate: togli la spunta a quelle che non ritirano. Se non ne resta nessuna, il banco assocerà la famiglia al ritiro.'
            : 'Se non conosci il codice, lascia vuoto: il banco assocerà la famiglia al ritiro.' }}
        </p>

        <template v-if="hasAssignedAssistiti">
          <div class="family-options" role="group" aria-label="Famiglie assegnate">
            <q-option-group
              :model-value="selectedCodes"
              :options="assistitoOptions"
              type="checkbox"
              color="primary"
              @update:model-value="onFamilySelection"
            />
          </div>
          <q-banner
            v-if="assistitoError"
            class="banco-error-banner q-mt-sm"
            rounded
            role="alert"
          >
            <template #avatar>
              <q-icon name="error_outline" aria-hidden="true" />
            </template>
            <div class="public-body">{{ assistitoError }}</div>
          </q-banner>
        </template>

        <template v-else>
          <q-input
            ref="assistitoInput"
            v-model="manualCode"
            label="Codice assistito (opzionale)"
            placeholder="es. FAM-001"
            outlined
            color="primary"
            class="public-field"
            maxlength="32"
            autocomplete="off"
            autocapitalize="characters"
            :error="Boolean(assistitoError)"
            :error-message="assistitoError"
            @update:model-value="assistitoError = ''"
          >
            <template #prepend>
              <q-icon name="badge" class="text-muted" aria-hidden="true" />
            </template>
          </q-input>
        </template>
      </q-card>

      <PublicMonthCalendar
        v-model="store.calendarMonth"
        class="public-section"
        :days="store.calendarDays"
        :selected-date="selectedDate"
        :loading="store.calendarLoading || (store.loadingSlots && !store.calendarDays.length)"
        @select="selectDay"
        @update:model-value="changeMonth"
      />

      <q-banner
        v-if="store.calendarError"
        class="banco-error-banner q-mb-md"
        rounded
        role="alert"
      >
        <template #avatar>
          <q-icon name="event_busy" aria-hidden="true" />
        </template>
        <div class="public-body">{{ store.calendarError }}</div>
      </q-banner>

      <div ref="dayDetail" class="day-detail">
        <q-card v-if="dayOptions.length > 1" class="banco-card public-card q-mb-md">
          <q-btn-dropdown
            v-model="dayMenuOpen"
            class="event-menu-trigger full-width public-action"
            outline
            no-caps
            color="primary"
            icon="list"
            :label="dayMenuLabel"
            content-class="event-menu-popup"
            menu-anchor="bottom left"
            menu-self="top left"
          >
            <q-list>
              <q-item
                v-for="option in dayOptions"
                :key="option.key"
                clickable
                v-close-popup
                @click="selectDayOption(option)"
              >
                <q-item-section avatar>
                  <q-icon
                    v-if="option.type === 'booking'"
                    name="schedule"
                    class="text-primary-strong"
                    aria-hidden="true"
                  />
                  <span
                    v-else
                    class="event-dot"
                    :style="{ background: eventColor(option.event) }"
                    aria-hidden="true"
                  />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="public-body text-weight-bold">{{ option.label }}</q-item-label>
                  <q-item-label class="public-meta">{{ option.caption }}</q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-icon
                    v-if="activeOption?.key === option.key"
                    name="check"
                    class="text-primary-strong"
                    aria-hidden="true"
                  />
                </q-item-section>
              </q-item>
            </q-list>
          </q-btn-dropdown>
        </q-card>

        <BookingSlotPicker
          v-if="activeOption?.type === 'booking'"
          :day="selectedDay"
          :current-booking="store.existingBooking"
          :loading="store.loadingSlots"
          @select="openConfirm"
          @cancel="openCancel"
        />

        <q-card v-if="activeEvent" class="banco-card public-card q-mb-md">
          <div
            :id="`event-${activeEvent.id}`"
            class="public-event"
            :style="{ borderLeftColor: eventColor(activeEvent) }"
          >
            <div class="row items-start no-wrap q-gutter-sm">
              <span
                class="event-dot"
                :style="{ background: eventColor(activeEvent) }"
                aria-hidden="true"
              />
              <div class="col" style="min-width: 0">
                <h3 class="public-event__title">{{ activeEvent.titolo }}</h3>
                <div class="public-meta q-mt-xs">
                  {{ formatDateLabel(activeEvent.data) }} · {{ activeEvent.ora_inizio }}<span v-if="activeEvent.ora_fine">–{{ activeEvent.ora_fine }}</span>
                  <span v-if="activeEvent.luogo"> · {{ activeEvent.luogo }}</span>
                </div>
                <div v-if="activeEvent.descrizione" class="public-body q-mt-xs">
                  {{ activeEvent.descrizione }}
                </div>
                <div class="row items-center q-gutter-sm q-mt-sm">
                  <span class="public-meta">
                    {{ activeEvent.iscritti }} {{ activeEvent.iscritti === 1 ? 'iscritto' : 'iscritti' }}
                  </span>
                  <q-btn
                    v-if="!activeEvent.iscritto"
                    unelevated
                    no-caps
                    color="primary"
                    icon="how_to_reg"
                    label="Partecipo"
                    class="public-compact-action"
                    :loading="store.signingEventId === activeEvent.id"
                    @click="joinEvent(activeEvent)"
                  />
                  <q-btn
                    v-else
                    outline
                    no-caps
                    color="negative"
                    icon="cancel"
                    label="Annulla iscrizione"
                    class="public-compact-action"
                    :loading="store.signingEventId === activeEvent.id"
                    @click="leaveEvent(activeEvent)"
                  />
                  <q-badge
                    v-if="activeEvent.iscritto"
                    rounded
                    class="bg-positive-soft text-positive-strong public-status-badge"
                  >
                    <q-icon name="check_circle" size="14px" aria-hidden="true" />
                    <span>Sei iscritto</span>
                  </q-badge>
                </div>
              </div>
            </div>
          </div>
        </q-card>

        <EmptyState
          v-if="selectedDate && !dayOptions.length"
          icon="event_busy"
          :title="emptyDayTitle"
          :description="emptyDayDescription"
          class="q-mb-md"
        />
      </div>

      <footer class="public-footer public-meta text-center q-mt-lg">
        <p class="q-mb-none">
          Per assistenza contatta i volontari del banco.
        </p>
      </footer>
    </main>

    <BookingConfirmDialog
      v-model="confirmOpen"
      :day-label="selectedDayLabel"
      :booking-slot="pendingSlot"
      :assistito="selectedAssistito"
      :assistiti="selectedAssistiti"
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
import { useRouter } from 'vue-router'
import { Notify } from 'quasar'
import { useAuthStore } from 'src/stores/auth'
import { usePublicBookingStore } from 'src/stores/publicBooking'
import PublicMonthCalendar from 'src/components/Public/PublicMonthCalendar.vue'
import BookingSlotPicker from 'src/components/Public/BookingSlotPicker.vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import { eventColor } from 'src/utils/theme'
import { todayISO } from 'src/utils/format'
import { scrollBehavior } from 'src/utils/motion'
import BookingConfirmDialog from 'src/components/Public/BookingConfirmDialog.vue'
import BookingCancelDialog from 'src/components/Public/BookingCancelDialog.vue'
import {
  assistitoLabel,
  bookingFamiglie,
  dayLabel,
  defaultFamilyCodes,
  firstAvailableDate,
  formatDateLabel,
  isSlotAvailable
} from 'src/components/Public/publicBookingUtils'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const store = usePublicBookingStore()
const auth = useAuthStore()
const router = useRouter()
const isDemoEnvironment = import.meta.env.MODE !== 'production'

const isStaffUser = computed(() => auth.isAuthenticated && !auth.isVolunteer)
const showStaffAccess = computed(() => !auth.isAuthenticated || isStaffUser.value)
const staffAccessTo = computed(() => (isStaffUser.value ? auth.homeRoute : '/login'))
const staffAccessLabel = computed(() =>
  isStaffUser.value ? "Torna all'app" : 'Accesso staff'
)
const staffAccessIcon = computed(() => (isStaffUser.value ? 'arrow_back' : 'lock'))

const emailDraft = ref(store.email)
const emailError = ref('')
const submittingEmail = ref(false)
const loggingOut = ref(false)
const emailInput = ref(null)
const emailCard = ref(null)

const selectedDate = ref('')
const selectedDayView = ref('')
const dayMenuOpen = ref(false)
const selectedCodes = ref([])
const selectionTouched = ref(false)
const manualCode = ref('')
const assistitoError = ref('')
const assistitoInput = ref(null)

const pendingSlot = ref(null)
const confirmOpen = ref(false)
const cancelOpen = ref(false)
const successBanner = ref(null)
const dayDetail = ref(null)

const selectedDay = computed(
  () =>
    store.calendarDays.find((day) => day.date === selectedDate.value) ||
    store.days.find((day) => day.date === selectedDate.value) ||
    null
)

const selectedDayLabel = computed(() =>
  selectedDay.value ? dayLabel(selectedDay.value) : ''
)

const hasAvailableSlot = (day) =>
  (day?.slots || []).some((slot) => isSlotAvailable(slot))

const dayOptions = computed(() => {
  const day = selectedDay.value
  if (!day) return []

  const options = []
  const isCurrentBookingDay = store.existingBooking?.date === day.date
  if ((day.slots || []).length && (hasAvailableSlot(day) || isCurrentBookingDay)) {
    options.push({
      key: 'booking',
      type: 'booking',
      label: 'Prenotazione consegna',
      caption: 'Scegli l’orario di ritiro'
    })
  }

  for (const event of day.events || []) {
    const time = event.ora_fine
      ? `${event.ora_inizio}–${event.ora_fine}`
      : event.ora_inizio
    options.push({
      key: `event:${event.id}`,
      type: 'event',
      event,
      label: event.titolo,
      caption: [time, event.luogo].filter(Boolean).join(' · ')
    })
  }

  return options
})

const emptyDayMessage = computed(() => {
  const day = selectedDay.value
  if (!day) return 'Nessun appuntamento in questo giorno.'
  const slots = day.slots || []
  if (slots.length && !hasAvailableSlot(day)) {
    return 'Le prenotazioni per questo giorno non sono ancora aperte. Potrai prenotare più vicino alla data di consegna.'
  }
  return 'Nessun appuntamento in questo giorno.'
})

const emptyDayTitle = computed(() => {
  const day = selectedDay.value
  if (day && (day.slots || []).length && !hasAvailableSlot(day)) {
    return 'Prenotazioni non ancora aperte'
  }
  return 'Nessun appuntamento'
})

const emptyDayDescription = computed(() => emptyDayMessage.value)

const activeOption = computed(() => {
  const options = dayOptions.value
  const chosen = options.find((option) => option.key === selectedDayView.value)
  if (chosen) return chosen
  return options.length === 1 ? options[0] : null
})

const activeEvent = computed(() =>
  activeOption.value?.type === 'event' ? activeOption.value.event : null
)

const dayMenuLabel = computed(() => {
  if (dayOptions.value.length < 2) return ''
  return activeOption.value?.label || `Scegli cosa vedere (${dayOptions.value.length})`
})

const hasAssignedAssistiti = computed(
  () => (store.volunteer?.assistiti || []).length > 0
)

const assistitoOptions = computed(() =>
  (store.volunteer?.assistiti || [])
    .filter((assistito) => assistito?.codice)
    .map((assistito) => ({
      label: assistitoLabel(assistito) || 'Famiglia',
      value: assistito.codice
    }))
)

const selectedAssistiti = computed(() => {
  if (hasAssignedAssistiti.value) {
    return (store.volunteer?.assistiti || []).filter((assistito) =>
      selectedCodes.value.includes(assistito.codice)
    )
  }

  const code = manualCode.value.trim().toUpperCase()
  return code ? [{ codice: code, nome_referente: null }] : []
})

const selectedAssistito = computed(() => selectedAssistiti.value[0] || null)

const activeBookingDayLabel = computed(() => {
  const booking = store.existingBooking
  if (!booking) return ''
  const day = store.days.find((item) => item.date === booking.date)
  return day ? dayLabel(day) : formatDateLabel(booking.date)
})

const activeBookingFamiglie = computed(() => bookingFamiglie(store.existingBooking))

function ensureSelectedDate() {
  const days = store.calendarDays.length ? store.calendarDays : store.days
  if (!days.length) {
    selectedDate.value = ''
    selectedDayView.value = ''
    dayMenuOpen.value = false
    return
  }

  if (selectedDate.value && days.some((day) => day.date === selectedDate.value)) {
    return
  }

  const bookingDate = store.existingBooking?.date
  if (bookingDate && days.some((day) => day.date === bookingDate)) {
    selectedDate.value = bookingDate
    return
  }

  const today = todayISO()
  const futureDays = days.filter((day) => day.date >= today)

  // Il primo giorno davvero prenotabile, anche se cade nel mese successivo.
  const firstBookable = firstAvailableDate(store.days) || firstAvailableDate(futureDays)
  if (firstBookable && futureDays.some((day) => day.date === firstBookable)) {
    selectedDate.value = firstBookable
    return
  }

  // Se non ci sono ancora slot prenotabili, punta al prossimo giorno utile
  // futuro (mai a un giorno passato).
  const firstFutureWithSlots = futureDays.find((day) => (day.slots || []).length > 0)
  const firstFutureEvent = futureDays.find((day) => (day.events || []).length > 0)
  selectedDate.value = (firstFutureWithSlots || firstFutureEvent)?.date || ''
}

async function changeMonth(month) {
  selectedDate.value = ''
  selectedDayView.value = ''
  dayMenuOpen.value = false
  await store.loadCalendar(month)
  ensureSelectedDate()
}

function syncAssistitoSelection() {
  const assistiti = store.volunteer?.assistiti || []
  const bookingCode =
    bookingFamiglie(store.existingBooking)[0]?.codice ||
    store.existingBooking?.assistito?.codice ||
    ''
  assistitoError.value = ''

  if (assistiti.length) {
    manualCode.value = ''
    const available = new Set(assistiti.map((assistito) => assistito.codice))
    if (!selectionTouched.value) {
      selectedCodes.value = defaultFamilyCodes(assistiti, store.existingBooking)
      return
    }
    selectedCodes.value = selectedCodes.value.filter((code) => available.has(code))
    return
  }

  selectedCodes.value = []
  if (!manualCode.value && bookingCode) manualCode.value = bookingCode
}

function onFamilySelection(value) {
  selectionTouched.value = true
  assistitoError.value = ''
  selectedCodes.value = Array.isArray(value) ? value : []
}

async function refreshSlots({ syncSelection = true } = {}) {
  const result = await store.loadSlots()

  // Posiziona il calendario sul mese del primo giorno prenotabile (o della
  // prenotazione attiva), invece del mese corrente.
  const target = store.existingBooking?.date || firstAvailableDate(store.days)
  const month = target ? target.slice(0, 7) : store.calendarMonth
  await store.loadCalendar(month, { silent: true })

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
  element.scrollIntoView({ behavior: scrollBehavior(), block: 'center' })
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
  selectedDayView.value = ''
  dayMenuOpen.value = false
  selectedCodes.value = []
  selectionTouched.value = false
  manualCode.value = ''
  assistitoError.value = ''

  try {
    const result = await refreshSlots({ syncSelection: true })
    if (result.ok) {
      Notify.create({
        type: store.volunteer ? 'positive' : 'info',
        message: store.volunteer
          ? 'Email riconosciuta. Scegli giorno e orario.'
          : 'Email non ancora registrata: puoi prenotare lo stesso. Se conosci il codice famiglia, inseriscilo.',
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
  selectedDayView.value = ''
  dayMenuOpen.value = false
  selectedCodes.value = []
  selectionTouched.value = false
  manualCode.value = ''
  assistitoError.value = ''

  await nextTick()
  emailInput.value?.focus()
  await refreshSlots({ syncSelection: true })
}

async function reload() {
  await refreshSlots({ syncSelection: true })
}

async function scrollToDayDetail() {
  await nextTick()
  dayDetail.value?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
}

async function selectDay(dayOrDate) {
  const date = typeof dayOrDate === 'string' ? dayOrDate : dayOrDate.date
  selectedDate.value = date
  selectedDayView.value = ''
  dayMenuOpen.value = false

  await nextTick()
  const options = dayOptions.value
  if (options.length === 1) selectedDayView.value = options[0].key

  await scrollToDayDetail()
  if (options.length > 1) {
    await nextTick()
    dayMenuOpen.value = true
  }
}

async function selectDayOption(option) {
  selectedDayView.value = option.key
  dayMenuOpen.value = false
  await scrollToDayDetail()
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
    emailCard.value?.$el?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' })
    emailInput.value?.focus()
    return
  }

  store.clearActionError()
  pendingSlot.value = slot
  confirmOpen.value = true
}

async function confirmBooking() {
  if (store.submitting) return
  if (!pendingSlot.value || !selectedDay.value) return

  const result = await store.book({
    codiciAssistiti: selectedCodes.value,
    codiceAssistito: selectedAssistito.value?.codice || '',
    date: selectedDay.value.date,
    time: pendingSlot.value.time
  })

  if (result.ok) {
    confirmOpen.value = false
    await store.loadCalendar(store.calendarMonth, { silent: true })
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
    await store.loadCalendar(store.calendarMonth, { silent: true })
    await focusSuccess()
  }
}

async function requireEmailForEvent() {
  if (store.email) return true
  Notify.create({
    type: 'warning',
    message: 'Inserisci prima la tua email per segnarti all’evento.',
    icon: 'mail',
    timeout: 3000
  })
  await nextTick()
  emailCard.value?.$el?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' })
  emailInput.value?.focus()
  return false
}

async function joinEvent(event) {
  if (!(await requireEmailForEvent())) return
  const result = await store.signupEvent(event.id)
  if (!result.ok) {
    Notify.create({ type: 'negative', message: result.message, timeout: 4000 })
    return
  }
  Notify.create({ type: 'positive', message: result.message, timeout: 3500 })
}

async function leaveEvent(event) {
  if (!(await requireEmailForEvent())) return
  const result = await store.cancelEventSignup(event.id)
  if (!result.ok) {
    Notify.create({ type: 'negative', message: result.message, timeout: 4000 })
    return
  }
  Notify.create({ type: 'positive', message: result.message, timeout: 3500 })
}

async function logoutVolunteer() {
  loggingOut.value = true
  try {
    await auth.logout()
    router.replace('/prenota')
  } finally {
    loggingOut.value = false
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
  min-height: 100dvh;
  background: var(--banco-background);
}

.public-container {
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  padding-right: 16px;
  padding-left: 16px;
}

.public-hero {
  border-radius: 0 0 24px 24px;
  box-shadow: var(--banco-shadow);
}

.public-hero__inner {
  padding-top: 24px;
  padding-bottom: 24px;
}

.public-hero__heading {
  min-width: 0;
}

.public-hero__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: 0 0 44px;
  border-radius: 12px;
  background: var(--banco-white-18);
  color: var(--banco-on-hero);
}

.public-hero__title {
  color: var(--banco-on-hero);
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.15;
  overflow-wrap: anywhere;
}

.public-hero__subtitle {
  color: var(--banco-on-hero);
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.public-hero__text {
  max-width: 46ch;
  color: var(--banco-on-hero);
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.5;
}

.public-hero__action {
  min-width: 44px;
  min-height: 44px;
  color: var(--banco-on-hero) !important;
  background: var(--banco-white-18);
}

.public-hero__action:focus-visible {
  outline-color: var(--banco-on-hero) !important;
}

.public-main {
  padding-top: 24px;
  padding-bottom: 40px;
}

.public-section {
  margin-bottom: 24px;
}

.public-card {
  padding: 16px;
}

.email-card {
  box-shadow: var(--banco-shadow-sm);
}

.identity-change {
  flex: 0 0 auto;
  min-height: 44px;
}

.identity-email {
  max-width: 100%;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.public-inline-status {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.public-inline-status :deep(.q-icon),
.public-inline-status :deep(.q-spinner) {
  flex: 0 0 auto;
  margin-top: 1px;
}

.family-options {
  display: grid;
  gap: 4px;
}

.family-options :deep(.q-checkbox) {
  min-height: 44px;
  align-items: center;
}

.family-options :deep(.q-checkbox__label) {
  white-space: normal;
  overflow-wrap: anywhere;
  font-size: 1rem;
  line-height: 1.4;
}

.public-field :deep(.q-field__native),
.public-field :deep(.q-field__input) {
  font-size: 1rem;
}

.public-action {
  min-height: 48px;
  font-size: 1rem;
  font-weight: 600;
}

.public-compact-action {
  min-height: 44px;
  font-size: 1rem;
}

.public-event {
  border: 1px solid var(--banco-border);
  border-left: 5px solid var(--banco-primary);
  border-radius: 16px;
  padding: 16px;
  background: var(--banco-surface);
}

.public-event__title {
  margin: 0;
  color: var(--banco-ink);
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.event-dot {
  width: 12px;
  height: 12px;
  flex: 0 0 auto;
  margin-top: 6px;
  border-radius: 50%;
}

.day-detail {
  scroll-margin-top: 12px;
}

.public-footer {
  max-width: 46ch;
  margin-right: auto;
  margin-left: auto;
  line-height: 1.5;
}

.public-booking :deep(.q-field--focused .q-field__control) {
  box-shadow: 0 0 0 3px var(--banco-focus-ring);
}

.public-booking :deep(.q-banner__content) {
  min-width: 0;
}

.public-booking :deep(.q-banner__actions) {
  flex-wrap: wrap;
  gap: 8px;
}

@media (min-width: 600px) {
  .public-container {
    padding-right: 24px;
    padding-left: 24px;
  }

  .public-hero__inner {
    padding-top: 32px;
    padding-bottom: 32px;
  }

  .public-hero__title {
    font-size: 2.25rem;
    line-height: 1.1;
  }

  .public-hero__subtitle {
    font-size: 1.125rem;
  }

  .public-hero__text {
    font-size: 1.0625rem;
  }

  .public-main {
    padding-top: 32px;
    padding-bottom: 48px;
  }

  .public-section {
    margin-bottom: 32px;
  }

  .public-card {
    padding: 20px;
  }

  .public-event {
    padding: 20px;
  }
}
</style>
