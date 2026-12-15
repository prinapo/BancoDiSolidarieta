<template>
  <q-page padding aria-label="Distribuzione">
    <div class="page-wrap">
      <div class="distribution-toolbar row items-center justify-between q-gutter-sm q-mb-md">
        <div class="row items-center q-gutter-sm">
          <DateField
            v-model="date"
            :label="dateFieldLabel"
            class="distribution-date"
          />
          <q-btn
            flat
            round
            dense
            icon="refresh"
            aria-label="Ricarica prenotazioni e associazioni"
            :loading="store.distributionLoading || reloadingAssociations"
            @click="reloadAssociations"
          >
            <q-tooltip>Ricarica prenotazioni e associazioni</q-tooltip>
          </q-btn>
        </div>
        <q-toggle
          v-model="onlyPending"
          color="primary"
          label="Solo da consegnare"
          class="distribution-toggle"
        />
      </div>

      <q-card class="banco-card q-pa-md q-mb-md">
        <q-input
          v-model="search"
          outlined
          dense
          clearable
          label="Cerca codice, referente o volontario"
          aria-label="Cerca nelle prenotazioni del giorno"
        >
          <template #prepend>
            <q-icon name="search" />
          </template>
        </q-input>

        <div class="count-row" aria-live="polite">
          <span class="count-item count-item--total">
            <span class="count-dot count-dot--total" aria-hidden="true" />
            <span class="count-label">Prenotati</span>
            <q-skeleton v-if="store.distributionLoading" type="text" width="20px" />
            <strong v-else class="count-value">{{ counts.total }}</strong>
          </span>
          <span class="count-item count-item--done">
            <span class="count-dot count-dot--done" aria-hidden="true" />
            <span class="count-label">Consegnati</span>
            <q-skeleton v-if="store.distributionLoading" type="text" width="20px" />
            <strong v-else class="count-value">{{ counts.consegnati }}</strong>
          </span>
          <span class="count-item count-item--missed">
            <span class="count-dot count-dot--missed" aria-hidden="true" />
            <span class="count-label">Non venuti</span>
            <q-skeleton v-if="store.distributionLoading" type="text" width="20px" />
            <strong v-else class="count-value">{{ counts.nonVenuti }}</strong>
          </span>
        </div>
      </q-card>

      <q-banner v-if="store.distributionError" class="banco-error-banner q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.distributionError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="refresh"
            label="Riprova"
            @click="store.loadDistribution(date)"
          />
        </div>
      </q-banner>

      <div v-if="store.distributionLoading" class="column q-gutter-sm">
        <q-card v-for="index in 4" :key="index" class="banco-card q-pa-md">
          <q-skeleton type="text" width="40%" />
          <q-skeleton type="text" width="70%" class="q-mt-sm" />
          <q-skeleton type="rect" height="44px" class="q-mt-md" />
        </q-card>
      </div>

      <EmptyState
        v-else-if="!filteredBookings.length"
        :title="emptyTitle"
        :description="emptyDescription"
        icon="event_busy"
      />

      <div v-else class="column q-gutter-sm">
        <q-card v-for="booking in filteredBookings" :key="booking.id" class="banco-card booking-card">
          <q-card-section class="booking-row">
            <div class="booking-main">
              <div class="booking-title">
                <span class="booking-time text-h6 text-primary text-weight-bold">
                  {{ booking.time || '—' }}
                </span>
                <span class="booking-family text-subtitle1 text-weight-bold text-ink">
                  {{ booking.assistito?.referente || 'Famiglia da associare' }}
                </span>
              </div>
              <div class="booking-meta row items-center q-gutter-xs q-mt-xs">
                <StatusBadge :status="booking.stato" />
                <q-badge v-if="!booking.assistito?.id" color="warning" label="da associare" />
                <span
                  v-if="booking.volontario?.nome || booking.volontario?.email"
                  class="text-caption text-muted"
                >
                  Volontario: {{ booking.volontario?.nomeCompleto || booking.volontario?.nome || booking.volontario?.email }}
                </span>
                <q-space />
                <q-btn flat dense round size="sm" icon="more_vert" aria-label="Altre azioni">
                  <q-menu>
                    <q-list>
                      <q-item
                        v-if="isPending(booking) && bookingHasFamily(booking)"
                        clickable
                        v-close-popup
                        @click="openAssociate(booking)"
                      >
                        <q-item-section avatar>
                          <q-icon name="edit_note" size="18px" />
                        </q-item-section>
                        <q-item-section>Modifica famiglie</q-item-section>
                      </q-item>
                      <q-item clickable v-close-popup @click="openMessage(booking)">
                        <q-item-section avatar>
                          <q-icon name="mail" size="18px" />
                        </q-item-section>
                        <q-item-section>Invia messaggio</q-item-section>
                      </q-item>
                      <q-item
                        v-if="canCancelBooking(booking)"
                        clickable
                        v-close-popup
                        @click="openCancelBooking(booking)"
                      >
                        <q-item-section avatar>
                          <q-icon name="cancel" size="18px" />
                        </q-item-section>
                        <q-item-section>Annulla prenotazione</q-item-section>
                      </q-item>
                    </q-list>
                  </q-menu>
                </q-btn>
              </div>
              <div v-if="bookingFamilies(booking).length > 1" class="booking-families q-mt-xs">
                <span class="text-caption text-muted">Famiglie:</span>
                <q-badge
                  v-for="famiglia in bookingFamilies(booking)"
                  :key="famiglia.id"
                  class="bg-primary-soft text-primary-strong"
                >
                  {{ famiglia.referente || 'Famiglia' }}
                </q-badge>
              </div>
              <div v-if="booking.ritiratoDa" class="text-caption text-muted q-mt-xs">
                Ritirato da: {{ booking.ritiratoDa }}
                <q-badge v-if="booking.delegato" color="warning" label="delegato" class="q-ml-xs" />
              </div>
            </div>

            <div v-if="isPending(booking)" class="booking-actions">
              <template v-if="bookingHasFamily(booking)">
                <q-btn
                  dense
                  no-caps
                  color="positive"
                  icon="check_circle"
                  label="Ritirato"
                  size="sm"
                  class="action-button"
                  :disable="Boolean(store.checkinLoadingId)"
                  @click="openConfirm(booking, 'consegnato')"
                />
                <q-btn
                  dense
                  no-caps
                  color="negative"
                  icon="person_off"
                  label="Non venuto"
                  size="sm"
                  class="action-button"
                  :disable="Boolean(store.checkinLoadingId)"
                  @click="openConfirm(booking, 'non_venuto')"
                />
              </template>
              <template v-else>
                <q-btn
                  dense
                  no-caps
                  color="primary"
                  icon="link"
                  label="Associa"
                  size="sm"
                  class="action-button"
                  :disable="Boolean(store.checkinLoadingId) || reloadingAssociations"
                  @click="openAssociate(booking)"
                />
                <q-btn
                  outline
                  dense
                  no-caps
                  color="primary"
                  icon="refresh"
                  label="Aggiorna"
                  size="sm"
                  class="action-button"
                  :loading="reloadingAssociations"
                  :disable="Boolean(store.checkinLoadingId) || reloadingAssociations"
                  @click="reloadAssociations"
                />
              </template>
            </div>
            <div v-else-if="booking.outcome === 'consegnato'" class="booking-actions">
              <q-btn
                outline
                dense
                no-caps
                color="negative"
                icon="undo"
                label="Annulla"
                size="sm"
                class="action-button"
                :loading="store.checkinLoadingId === booking.id"
                :disable="Boolean(store.checkinLoadingId)"
                @click="confirmUndo(booking)"
              />
            </div>
          </q-card-section>
        </q-card>
      </div>

      <div class="row justify-center q-mt-md">
        <q-btn
          outline
          no-caps
          color="primary"
          icon="person_add"
          label="Senza prenotazione"
          :disable="!walkinOptions.length"
          @click="openWalkin"
        />
      </div>
    </div>

    <q-dialog v-model="confirmOpen" :persistent="Boolean(store.checkinLoadingId)">
      <q-card style="width: min(480px, 92vw); border-radius: 18px">
        <q-card-section>
          <div class="text-h6 text-primary">
            {{ selectedAction === 'consegnato' ? 'Conferma consegna' : 'Conferma mancata presenza' }}
          </div>
          <div class="text-body2 text-muted q-mt-xs">
            {{ selectedBooking?.assistito?.codice || 'Assistito' }}
            <span v-if="selectedBooking?.assistito?.referente">
              · {{ selectedBooking.assistito.referente }}
            </span>
            <span v-if="selectedBooking?.time"> · ore {{ selectedBooking.time }}</span>
          </div>
        </q-card-section>

        <q-card-section v-if="selectedAction === 'consegnato'" class="q-pt-none">
          <div v-if="selectedBooking?.famiglie?.length > 1" class="q-mb-md">
            <div class="text-caption text-muted q-mb-xs">Famiglie da consegnare</div>
            <div
              v-for="famiglia in selectedBooking.famiglie"
              :key="famiglia.id"
              class="text-body2 text-ink"
            >
              {{ famiglia.referente || 'Famiglia' }}
              <span v-if="famiglia.codice" class="text-caption text-muted"> · {{ famiglia.codice }}</span>
            </div>
          </div>
          <div v-else class="text-body2 text-ink q-mb-md">
            Famiglia: <strong>{{ selectedBooking.assistito.codice }}</strong>
            <span v-if="selectedBooking.assistito.referente"> · {{ selectedBooking.assistito.referente }}</span>
          </div>

          <q-input
            v-model="ritiratoDa"
            label="Chi ritira (opzionale)"
            outlined
            maxlength="255"
            hint="Es. figlio, amico, delegato"
          />
          <q-checkbox v-model="delegato" label="Ritiro effettuato da un delegato" class="q-mt-sm" />
        </q-card-section>

        <q-card-section v-if="selectedAction === 'non_venuto'" class="q-pt-none">
          <q-input
            v-model="motivo"
            label="Motivo (opzionale)"
            outlined
            autogrow
            type="textarea"
            maxlength="200"
            counter
          />
        </q-card-section>

        <q-card-section v-if="store.checkinError" class="q-pt-none">
          <q-banner class="banco-error-banner" rounded>{{ store.checkinError }}</q-banner>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn
            flat
            no-caps
            label="Annulla"
            :disable="Boolean(store.checkinLoadingId)"
            @click="closeConfirm"
          />
          <q-btn
            unelevated
            no-caps
            :color="selectedAction === 'consegnato' ? 'positive' : 'negative'"
            :label="selectedAction === 'consegnato' ? 'Conferma consegna' : 'Conferma non venuto'"
            :loading="Boolean(store.checkinLoadingId)"
            @click="confirmCheckin"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <MessageDialog
      v-model="messageOpen"
      title="Invia messaggio"
      :subtitle="messageSubtitle"
      hint="Email registrata nella cronologia notifiche."
      :loading="sendingMessage"
      :error="store.checkinError"
      @send="sendMessage"
    />

    <q-dialog v-model="cancelBookingOpen">
      <q-card style="width: min(460px, 94vw); border-radius: 18px">
        <q-card-section>
          <div class="text-h6 text-primary">Annullare la prenotazione?</div>
          <div class="text-body2 text-muted q-mt-xs">
            {{ cancelTarget?.assistito?.referente || 'Famiglia' }}
            <span v-if="cancelTarget?.time"> · ore {{ cancelTarget.time }}</span>
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <q-input
            v-model="cancelBookingMessage"
            type="textarea"
            autogrow
            outlined
            dense
            label="Messaggio per chi ha prenotato (opzionale)"
            maxlength="500"
          />
          <q-banner v-if="store.checkinError" class="banco-error-banner q-mt-sm" rounded>
            {{ store.checkinError }}
          </q-banner>
        </q-card-section>
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat no-caps label="No" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="negative"
            label="Annulla prenotazione"
            :loading="cancellingBooking"
            @click="confirmCancelBooking"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="walkinOpen">
      <q-card style="width: min(500px, 94vw); border-radius: 18px">
        <q-card-section>
          <div class="text-h6 text-primary">Consegna senza prenotazione</div>
          <div class="text-caption text-muted">
            Scegli una famiglia attiva non prenotata per questa data.
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <q-select
            v-model="walkinAssistitoId"
            :options="walkinOptions"
            option-label="label"
            option-value="value"
            emit-value
            map-options
            outlined
            label="Famiglia"
            :error="!walkinOptions.length"
            :error-message="walkinOptions.length ? '' : 'Nessuna famiglia disponibile'"
          />
          <q-input
            v-model="walkinRitiratoDa"
            outlined
            dense
            label="Chi ritira (opzionale)"
            maxlength="255"
            class="q-mt-sm"
          />
          <q-checkbox v-model="walkinDelegato" label="Ritirato da un delegato" class="q-mt-sm" />
          <q-input
            v-model="walkinNote"
            type="textarea"
            autogrow
            outlined
            dense
            maxlength="300"
            label="Note (opzionale)"
            class="q-mt-sm"
          />
          <q-banner v-if="store.checkinError" class="banco-error-banner q-mt-sm" rounded>
            {{ store.checkinError }}
          </q-banner>
        </q-card-section>
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat no-caps label="Annulla" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Registra consegna"
            :disable="!walkinAssistitoId"
            :loading="walkinSaving"
            @click="confirmWalkin"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Dialog, Notify } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import StatusBadge from 'src/components/Staff/StatusBadge.vue'
import MessageDialog from 'src/components/Staff/MessageDialog.vue'
import DateField from 'src/components/Common/DateField.vue'
import { useStaffStore } from 'src/stores/staff'
import { todayISO } from 'src/utils/format'

const DISTRIBUTION_DATE_KEY = 'banco_distribution_date'
const route = useRoute()
const router = useRouter()

function validRouteDate() {
  const value = String(route.query.date || '')
  const parsed = new Date(`${value}T12:00:00Z`)
  if (!value || Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10) === value ? value : null
}

function readDistributionDate() {
  const fromRoute = validRouteDate()
  if (fromRoute) return fromRoute
  const stored = localStorage.getItem(DISTRIBUTION_DATE_KEY)
  if (stored) {
    const parsed = new Date(`${stored}T12:00:00Z`)
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === stored) {
      return stored
    }
  }
  return store.distributionDate || todayISO()
}

const store = useStaffStore()
const date = ref(readDistributionDate())
const search = ref('')
const onlyPending = ref(false)
const dateFieldLabel = computed(() => (date.value === todayISO() ? 'Oggi' : 'Data'))
const confirmOpen = ref(false)
const selectedBooking = ref(null)
const selectedAction = ref('consegnato')
const motivo = ref('')
const ritiratoDa = ref('')
const delegato = ref(false)
const messageOpen = ref(false)
const messageTarget = ref(null)
const sendingMessage = ref(false)
const cancelBookingOpen = ref(false)
const cancelTarget = ref(null)
const cancelBookingMessage = ref('')
const cancellingBooking = ref(false)
const reloadingAssociations = ref(false)
const walkinOpen = ref(false)
const walkinAssistitoId = ref('')
const walkinRitiratoDa = ref('')
const walkinDelegato = ref(false)
const walkinNote = ref('')
const walkinSaving = ref(false)

const counts = computed(() => store.distributionCounts)

const walkinOptions = computed(() => {
  const bookedIds = new Set(
    (store.distribution.bookings || [])
      .map((booking) => booking.assistito?.id)
      .filter(Boolean)
  )
  return (store.assistiti || [])
    .filter((assistito) => assistito.stato === 'attivo' && !bookedIds.has(assistito.id))
    .map((assistito) => ({
      label: `${assistito.referente || 'Famiglia'}${assistito.codice ? ` · ${assistito.codice}` : ''}`,
      value: assistito.id
    }))
})

function bookingFamilies(booking) {
  const list = (booking?.famiglie || []).filter((famiglia) => famiglia?.id)
  if (list.length) return list
  return booking?.assistito?.id ? [booking.assistito] : []
}

const filteredBookings = computed(() => {
  const bookings = store.distribution.bookings || []
  const term = search.value.trim().toLowerCase()
  return bookings.filter((booking) => {
    if (onlyPending.value && !isPending(booking)) return false
    if (!term) return true
    return [
      booking.time,
      booking.assistito?.codice,
      booking.assistito?.referente,
      booking.volontario?.email,
      booking.volontario?.nome,
      booking.volontario?.cognome,
      booking.statusInfo?.label
    ].some((value) => String(value || '').toLowerCase().includes(term))
  })
})

const emptyTitle = computed(() => {
  if (search.value) return 'Nessun risultato'
  if (onlyPending.value) return 'Nessuna prenotazione da consegnare'
  return 'Nessuna prenotazione'
})

const emptyDescription = computed(() => {
  if (search.value) return 'Prova con un altro codice, referente o volontario.'
  if (onlyPending.value) return 'Tutte le prenotazioni del giorno risultano già gestite.'
  return 'Per questa data non risultano prenotazioni.'
})

function bookingHasFamily(booking) {
  return Boolean(booking?.assistito?.id || (booking?.famiglie || []).length)
}

function openAssociate(booking) {
  if (!booking?.id) return
  const query = {
    booking: booking.id,
    ritorno: `/distribuzione?date=${date.value}`
  }
  if (booking.volontario?.id) query.volontario = booking.volontario.id
  const ids = [...new Set(bookingFamilies(booking).map((famiglia) => famiglia.id).filter(Boolean))]
  if (ids.length) query.famiglie = ids.join(',')
  router.push({ path: '/assegnazioni', query })
}

async function reloadAssociations() {
  if (reloadingAssociations.value) return
  reloadingAssociations.value = true
  try {
    await Promise.all([store.loadDistribution(date.value), store.loadAssistiti()])
  } finally {
    reloadingAssociations.value = false
  }
}

function isPending(booking) {
  return !['consegnato', 'non_venuto', 'annullata', 'annullato'].includes(booking.outcome)
}


function confirmUndo(booking) {
  const target = booking.assistito?.referente || 'questa famiglia'
  Dialog.create({
    title: booking.walkin ? 'Annullare la consegna?' : 'Annullare il check-in?',
    message: booking.walkin
      ? `La consegna di ${target} verrà annullata e la famiglia tornerà non prenotata.`
      : `La consegna di ${target} verrà annullata e la prenotazione tornerà in attesa.`,
    cancel: true,
    persistent: true,
    ok: {
      label: booking.walkin ? 'Annulla consegna' : 'Annulla check-in',
      color: 'negative',
      unelevated: true
    }
  }).onOk(async () => {
    const success = await store.undoCheckin(booking.id)
    if (!success) {
      Notify.create({
        type: 'negative',
        message: store.checkinError || 'Impossibile annullare il check-in.'
      })
      return
    }
    Notify.create({
      type: 'positive',
      message: booking.walkin ? 'Consegna annullata.' : 'Check-in annullato.'
    })
  })
}

function canCancelBooking(booking) {
  return ['attiva', 'da_associare'].includes(booking.stato)
}

const messageSubtitle = computed(() => {
  if (!messageTarget.value) return ''
  return `${messageTarget.value.assistito?.referente || 'Famiglia'}${
    messageTarget.value.time ? ` · ore ${messageTarget.value.time}` : ''
  }`
})

function openMessage(booking) {
  messageTarget.value = booking
  store.clearCheckinError()
  messageOpen.value = true
}

async function sendMessage(text) {
  if (!messageTarget.value) return
  sendingMessage.value = true
  const success = await store.sendBookingMessage(messageTarget.value.id, text)
  sendingMessage.value = false
  if (!success) return
  messageOpen.value = false
  Notify.create({ type: 'positive', message: 'Messaggio registrato (email simulata).' })
}

function openCancelBooking(booking) {
  cancelTarget.value = booking
  cancelBookingMessage.value = ''
  cancelBookingOpen.value = true
}

async function confirmCancelBooking() {
  if (!cancelTarget.value) return
  cancellingBooking.value = true
  const success = await store.cancelBooking(cancelTarget.value.id, cancelBookingMessage.value)
  cancellingBooking.value = false
  if (!success) return
  cancelBookingOpen.value = false
  Notify.create({ type: 'positive', message: 'Prenotazione annullata.' })
}

function openWalkin() {
  walkinAssistitoId.value = ''
  walkinRitiratoDa.value = ''
  walkinDelegato.value = false
  walkinNote.value = ''
  store.clearCheckinError()
  walkinOpen.value = true
}

async function confirmWalkin() {
  if (!walkinAssistitoId.value) {
    Notify.create({ type: 'warning', message: 'Seleziona la famiglia.' })
    return
  }
  walkinSaving.value = true
  const success = await store.walkin({
    assistitoId: walkinAssistitoId.value,
    date: date.value,
    ritiratoDa: walkinRitiratoDa.value,
    delegato: walkinDelegato.value,
    note: walkinNote.value
  })
  walkinSaving.value = false
  if (!success) return
  walkinOpen.value = false
  Notify.create({ type: 'positive', message: 'Consegna senza prenotazione registrata.' })
}

function openConfirm(booking, action) {
  store.clearCheckinError()
  selectedBooking.value = booking
  selectedAction.value = action
  motivo.value = ''
  ritiratoDa.value = ''
  delegato.value = false
  confirmOpen.value = true
}

function closeConfirm() {
  if (store.checkinLoadingId) return
  confirmOpen.value = false
  selectedBooking.value = null
  store.clearCheckinError()
}

async function confirmCheckin() {
  if (!selectedBooking.value) return
  if (!bookingHasFamily(selectedBooking.value)) {
    Notify.create({
      type: 'warning',
      message: 'Associa una famiglia alla prenotazione prima di registrare l’esito.'
    })
    return
  }

  const success = await store.checkin({
    bookingId: selectedBooking.value.id,
    esito: selectedAction.value,
    motivo: motivo.value.trim() || null,
    assistitoId: null,
    ritiratoDa: ritiratoDa.value.trim() || null,
    delegato: delegato.value
  })
  if (!success) return
  Notify.create({
    type: 'positive',
    message:
      selectedAction.value === 'consegnato'
        ? 'Consegna registrata.'
        : 'Mancata presenza registrata.'
  })
  confirmOpen.value = false
  selectedBooking.value = null
}

watch(date, (value) => {
  if (!value) return
  localStorage.setItem(DISTRIBUTION_DATE_KEY, value)
  if (route.query.date !== value) {
    router.replace({ query: { ...route.query, date: value } })
  }
  store.loadDistribution(value)
})

onMounted(() => {
  store.loadDistribution(date.value)
  if (!store.assistiti.length) store.loadAssistiti()
})
</script>

<style scoped>
.booking-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.booking-main {
  flex: 1 1 auto;
  min-width: 0;
}

.booking-title {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
}

.booking-time {
  flex: 0 0 auto;
  line-height: 1.1;
}

.booking-family {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.booking-actions {
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  align-items: stretch;
  justify-content: flex-start;
  gap: 6px;
}

.action-button {
  min-width: 118px;
  min-height: 36px;
  border-radius: 10px;
  padding: 0 10px;
}


.distribution-toolbar {
  flex-wrap: wrap;
}

.distribution-date {
  width: 190px;
}

.distribution-toggle {
  margin-left: auto;
}

.count-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 18px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--banco-border);
  font-size: 0.85rem;
  color: var(--banco-muted);
}

.count-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 20px;
}

.count-label {
  white-space: nowrap;
}

.count-value {
  font-size: 1rem;
  line-height: 1;
  color: var(--banco-ink);
}

.count-item--total .count-value {
  color: var(--banco-primary);
}

.count-item--done .count-value {
  color: var(--banco-positive);
}

.count-item--missed .count-value {
  color: var(--banco-negative);
}

.count-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: 0 0 auto;
}

.count-dot--total {
  background: var(--banco-primary);
}

.count-dot--done {
  background: var(--banco-positive);
}

.count-dot--missed {
  background: var(--banco-negative);
}


@media (max-width: 599px) {
  .booking-actions {
    margin-left: auto;
  }
}
</style>
