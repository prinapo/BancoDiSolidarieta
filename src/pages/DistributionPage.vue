<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader title="Distribuzione" subtitle="Prenotazioni del giorno e check-in del ritiro.">
        <template #actions>
          <q-btn
            outline
            no-caps
            color="teal-9"
            icon="refresh"
            label="Aggiorna"
            :loading="store.distributionLoading"
            @click="store.loadDistribution(date)"
          />
        </template>
      </PageHeader>

      <q-card class="banco-card q-pa-md q-mb-md">
        <div class="row q-col-gutter-md items-end">
          <div class="col-12 col-sm-5">
            <q-input v-model="date" type="date" label="Data" outlined dense>
              <template #prepend>
                <q-icon name="event" />
              </template>
              <template #append>
                <q-btn flat dense no-caps color="teal-9" label="Oggi" @click="setToday" />
              </template>
            </q-input>
          </div>
          <div class="col-12 col-sm-7">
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
          </div>
        </div>

        <div class="row q-col-gutter-sm q-mt-md" aria-live="polite">
          <div class="col-4">
            <div class="count-chip count-chip--total">
              <div class="text-caption">Prenotati</div>
              <div class="text-h6 text-weight-bold">
                <q-skeleton v-if="store.distributionLoading" type="text" width="28px" />
                <span v-else>{{ counts.total }}</span>
              </div>
            </div>
          </div>
          <div class="col-4">
            <div class="count-chip count-chip--done">
              <div class="text-caption">Consegnati</div>
              <div class="text-h6 text-weight-bold">
                <q-skeleton v-if="store.distributionLoading" type="text" width="28px" />
                <span v-else>{{ counts.consegnati }}</span>
              </div>
            </div>
          </div>
          <div class="col-4">
            <div class="count-chip count-chip--missed">
              <div class="text-caption">Non venuti</div>
              <div class="text-h6 text-weight-bold">
                <q-skeleton v-if="store.distributionLoading" type="text" width="28px" />
                <span v-else>{{ counts.nonVenuti }}</span>
              </div>
            </div>
          </div>
        </div>
      </q-card>

      <q-banner v-if="store.distributionError" class="bg-red-1 text-red-9 q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.distributionError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="red-9"
            icon="refresh"
            label="Riprova"
            @click="store.loadDistribution(date)"
          />
        </div>
      </q-banner>

      <div v-if="store.distributionLoading" class="q-gutter-sm">
        <q-card v-for="index in 4" :key="index" class="banco-card q-pa-md">
          <q-skeleton type="text" width="40%" />
          <q-skeleton type="text" width="70%" class="q-mt-sm" />
          <q-skeleton type="rect" height="44px" class="q-mt-md" />
        </q-card>
      </div>

      <EmptyState
        v-else-if="!filteredBookings.length"
        :title="search ? 'Nessun risultato' : 'Nessuna prenotazione'"
        :description="
          search
            ? 'Prova con un altro codice, referente o volontario.'
            : 'Per questa data non risultano prenotazioni.'
        "
        icon="event_busy"
      />

      <div v-else class="q-gutter-sm">
        <q-card v-for="booking in filteredBookings" :key="booking.id" class="banco-card booking-card">
          <q-card-section class="row no-wrap q-gutter-md">
            <div class="booking-time text-h5 text-teal-9 text-weight-bold">
              {{ booking.time || '—' }}
            </div>
            <div class="col" style="min-width: 0">
              <div class="row items-center q-gutter-sm">
                <span class="text-subtitle1 text-weight-bold text-grey-9">
                  {{ booking.assistito?.codice || 'Famiglia da associare' }}
                </span>
                <q-badge v-if="!booking.assistito?.id" color="orange-8" label="da associare" />
                <StatusBadge :status="booking.stato" />
              </div>
              <div class="text-body2 text-grey-9 q-mt-xs">
                {{ booking.assistito?.referente || 'Da associare al ritiro' }}
              </div>
              <div
                v-if="booking.volontario?.nome || booking.volontario?.email"
                class="text-caption text-grey-6 q-mt-xs"
              >
                Volontario:
                {{ booking.volontario?.nome || booking.volontario?.email }}
              </div>
            </div>
          </q-card-section>

          <q-card-section v-if="isPending(booking)" class="q-pt-none">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-btn
                  unelevated
                  no-caps
                  color="green-7"
                  icon="check_circle"
                  label="Consegnato"
                  class="full-width action-button"
                  :disable="Boolean(store.checkinLoadingId)"
                  @click="openConfirm(booking, 'consegnato')"
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-btn
                  unelevated
                  no-caps
                  color="red-7"
                  icon="person_off"
                  label="Non venuto"
                  class="full-width action-button"
                  :disable="Boolean(store.checkinLoadingId)"
                  @click="openConfirm(booking, 'non_venuto')"
                />
              </div>
            </div>
          </q-card-section>
          <q-card-section v-else class="q-pt-none">
            <div class="text-caption text-grey-7">
              Esito registrato: {{ booking.statusInfo?.label || booking.stato }}
            </div>
            <div v-if="booking.ritiratoDa" class="text-caption text-grey-7 q-mt-xs">
              Ritirato da: {{ booking.ritiratoDa }}
              <q-badge v-if="booking.delegato" color="orange-8" label="delegato" class="q-ml-xs" />
            </div>
          </q-card-section>
        </q-card>
      </div>
    </div>

    <q-dialog v-model="confirmOpen" :persistent="Boolean(store.checkinLoadingId)">
      <q-card style="width: min(480px, 92vw); border-radius: 18px">
        <q-card-section>
          <div class="text-h6 text-teal-9">
            {{ selectedAction === 'consegnato' ? 'Conferma consegna' : 'Conferma mancata presenza' }}
          </div>
          <div class="text-body2 text-grey-7 q-mt-xs">
            {{ selectedBooking?.assistito?.codice || 'Assistito' }}
            <span v-if="selectedBooking?.assistito?.referente">
              · {{ selectedBooking.assistito.referente }}
            </span>
            <span v-if="selectedBooking?.time"> · ore {{ selectedBooking.time }}</span>
          </div>
        </q-card-section>

        <q-card-section v-if="selectedAction === 'consegnato'" class="q-pt-none">
          <q-select
            v-if="!selectedBooking?.assistito?.id"
            v-model="selectedAssistitoId"
            :options="assistitoOptions"
            option-label="label"
            option-value="value"
            emit-value
            map-options
            outlined
            label="Famiglia da associare"
            hint="Il volontario chiede la famiglia al ritiro"
            :error="Boolean(checkinFormError)"
            :error-message="checkinFormError"
          />
          <div v-else class="text-body2 text-grey-8 q-mb-md">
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
          <q-banner class="bg-red-1 text-red-9" rounded>{{ store.checkinError }}</q-banner>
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
            :color="selectedAction === 'consegnato' ? 'green-7' : 'red-7'"
            :label="selectedAction === 'consegnato' ? 'Conferma consegna' : 'Conferma non venuto'"
            :loading="Boolean(store.checkinLoadingId)"
            @click="confirmCheckin"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Notify } from 'quasar'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import StatusBadge from 'src/components/Staff/StatusBadge.vue'
import { useStaffStore } from 'src/stores/staff'
import { todayISO } from 'src/utils/format'

const store = useStaffStore()
const date = ref(store.distributionDate || todayISO())
const search = ref('')
const confirmOpen = ref(false)
const selectedBooking = ref(null)
const selectedAction = ref('consegnato')
const motivo = ref('')
const selectedAssistitoId = ref('')
const ritiratoDa = ref('')
const delegato = ref(false)
const checkinFormError = ref('')

const counts = computed(() => store.distributionCounts)

const assistitoOptions = computed(() =>
  (store.assistiti || []).map((assistito) => ({
    label: `${assistito.codice || '—'} — ${assistito.referente || 'Senza nome'}`,
    value: assistito.id
  }))
)

const filteredBookings = computed(() => {
  const bookings = store.distribution.bookings || []
  const term = search.value.trim().toLowerCase()
  if (!term) return bookings
  return bookings.filter((booking) =>
    [
      booking.time,
      booking.assistito?.codice,
      booking.assistito?.referente,
      booking.volontario?.email,
      booking.volontario?.nome,
      booking.statusInfo?.label
    ].some((value) => String(value || '').toLowerCase().includes(term))
  )
})

function isPending(booking) {
  return !['consegnato', 'non_venuto', 'annullata', 'annullato'].includes(booking.outcome)
}

function setToday() {
  date.value = todayISO()
}

function openConfirm(booking, action) {
  store.clearCheckinError()
  selectedBooking.value = booking
  selectedAction.value = action
  motivo.value = ''
  selectedAssistitoId.value = booking.assistito?.id || ''
  ritiratoDa.value = ''
  delegato.value = false
  checkinFormError.value = ''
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
  if (selectedAction.value === 'consegnato' && !selectedAssistitoId.value) {
    checkinFormError.value = 'Seleziona la famiglia prima di consegnare il pacco.'
    return
  }

  const success = await store.checkin({
    bookingId: selectedBooking.value.id,
    esito: selectedAction.value,
    motivo: motivo.value.trim() || null,
    assistitoId: selectedAssistitoId.value || null,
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
  if (value) store.loadDistribution(value)
})

onMounted(() => {
  store.loadDistribution(date.value)
  if (!store.assistiti.length) store.loadAssistiti()
})
</script>

<style scoped>
.booking-time {
  flex: 0 0 64px;
  line-height: 1.1;
}

.action-button {
  min-height: 48px;
  border-radius: 12px;
}

.count-chip {
  border-radius: 14px;
  padding: 10px 12px;
  background: #f1f5f9;
}

.count-chip--total {
  background: #e7f5f3;
}

.count-chip--done {
  background: #e8f5e9;
}

.count-chip--missed {
  background: #ffebee;
}

@media (max-width: 599px) {
  .booking-time {
    flex-basis: 56px;
  }
}
</style>
