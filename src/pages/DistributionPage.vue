<template>
  <q-page padding aria-label="Distribuzione" class="distribution-page">
    <div class="page-wrap">
      <div class="distribution-toolbar row items-center justify-between">
        <div class="row items-center distribution-date-row">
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
            class="distribution-refresh"
            aria-label="Ricarica prenotazioni e associazioni"
            :loading="store.distributionLoading || reloadingAssociations"
            @click="reloadAssociations"
          >
            <q-tooltip>Ricarica prenotazioni e associazioni</q-tooltip>
          </q-btn>
        </div>
        <div class="row items-center distribution-toggles">
          <q-toggle
            :model-value="onlyPending"
            color="primary"
            dense
            label="Da consegnare"
            aria-label="Mostra solo le prenotazioni da consegnare"
            class="distribution-toggle"
            @update:model-value="setOnlyPending"
          />
          <q-toggle
            :model-value="showWithoutBooking"
            color="primary"
            dense
            label="No prenotazione"
            aria-label="Mostra anche le famiglie senza prenotazione"
            class="distribution-toggle"
            @update:model-value="setShowWithoutBooking"
          />
        </div>
      </div>

      <q-card class="banco-card distribution-summary-card q-mb-sm">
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

        <div class="summary-row">
          <q-btn
            flat
            dense
            no-caps
            class="count-item count-item--total"
            :class="{ 'count-item--active': globalScope === 'all' }"
            :aria-pressed="globalScope === 'all' ? 'true' : 'false'"
            @click="setGlobalScope('all')"
          >
            <span class="count-dot count-dot--total" aria-hidden="true" />
            <span class="count-label">Assistiti</span>
            <strong class="count-value">{{ globalStats.assistitiAttivi }}</strong>
          </q-btn>
          <q-btn
            flat
            dense
            no-caps
            class="count-item count-item--done"
            :class="{ 'count-item--active': globalScope === 'ritirati' }"
            :aria-pressed="globalScope === 'ritirati' ? 'true' : 'false'"
            @click="setGlobalScope('ritirati')"
          >
            <span class="count-dot count-dot--done" aria-hidden="true" />
            <span class="count-label">Ritirati Consegna</span>
            <strong class="count-value">{{ globalStats.ritiratiCiclo }}</strong>
          </q-btn>
          <q-btn
            flat
            dense
            no-caps
            class="count-item count-item--missed"
            :class="{ 'count-item--active': globalScope === 'mancanti' }"
            :aria-pressed="globalScope === 'mancanti' ? 'true' : 'false'"
            @click="setGlobalScope('mancanti')"
          >
            <span class="count-dot count-dot--missed" aria-hidden="true" />
            <span class="count-label">Mancanti</span>
            <strong class="count-value">{{ globalStats.senzaNotizie }}</strong>
          </q-btn>
        </div>

        <div class="summary-row summary-row--day">
          <q-btn
            flat
            dense
            no-caps
            class="count-item count-item--total"
            :class="{ 'count-item--active': dayFilter === 'prenotati' }"
            :aria-pressed="dayFilter === 'prenotati' ? 'true' : 'false'"
            @click="setDayFilter('prenotati')"
          >
            <span class="count-dot count-dot--total" aria-hidden="true" />
            <span class="count-label">Prenotati</span>
            <strong class="count-value">{{ counts.total }}</strong>
          </q-btn>
          <q-btn
            flat
            dense
            no-caps
            class="count-item count-item--done"
            :class="{ 'count-item--active': dayFilter === 'consegnato' }"
            :aria-pressed="dayFilter === 'consegnato' ? 'true' : 'false'"
            @click="setDayFilter('consegnato')"
          >
            <span class="count-dot count-dot--done" aria-hidden="true" />
            <span class="count-label">Consegnati</span>
            <strong class="count-value">{{ counts.consegnati }}</strong>
          </q-btn>
          <q-btn
            flat
            dense
            no-caps
            class="count-item count-item--missed"
            :class="{ 'count-item--active': dayFilter === 'non_venuto' }"
            :aria-pressed="dayFilter === 'non_venuto' ? 'true' : 'false'"
            @click="setDayFilter('non_venuto')"
          >
            <span class="count-dot count-dot--missed" aria-hidden="true" />
            <span class="count-label">Non ritira</span>
            <strong class="count-value">{{ counts.nonVenuti }}</strong>
          </q-btn>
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
            @click="reloadAssociations"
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
        v-else-if="!filteredRows.length"
        :title="emptyTitle"
        :description="emptyDescription"
        icon="event_busy"
      />

      <div v-else>
        <div v-for="group in groupedRows" :key="group.key" class="time-group">
          <div class="time-group__header row items-center q-mb-xs">
            <span class="time-group__time text-subtitle1 text-weight-bold text-primary">
              {{ group.time || 'Senza prenotazione' }}
            </span>
          </div>
          <div class="distribution-list">
            <EntityCard
              v-for="row in group.rows"
              :key="row.key"
              class="booking-card"
              dense
              side-align="start"
            >
              <template #title>
                <span class="booking-family entity-card__title">
                  {{ row.famiglia?.referente || 'Famiglia da associare' }}
                </span>
                <span v-if="row.famiglia?.codice" class="text-caption text-muted">
                  {{ row.famiglia.codice }}
                </span>
              </template>

              <div class="booking-meta-line">
                <StatusBadge v-if="row.outcome" :status="row.outcome" />
                <q-badge v-if="!row.hasFamily" color="warning" label="Da associare" />
                <q-badge
                  v-if="row.type === 'assistito' && row.ciclo?.mancante"
                  color="warning"
                  label="Mancante"
                />
                <span class="text-caption text-muted booking-volunteers">
                  {{ volontariLabel(row) }}
                </span>
              </div>
              <div
                v-for="duplicato in row.duplicati || []"
                :key="duplicato.id"
                class="text-caption text-warning-strong q-mt-xs"
              >
                Altra prenotazione alle {{ duplicato.time }}<span
                  v-if="duplicato.volontario?.nome || duplicato.volontario?.email"
                >
                  · {{ duplicato.volontario.nome || duplicato.volontario.email }}</span>
              </div>
              <div v-if="row.consegna?.ritirato_da" class="text-caption text-muted q-mt-xs">
                Ritirato da: {{ row.consegna.ritirato_da }}
                <q-badge v-if="row.consegna.delegato" color="warning" label="delegato" class="q-ml-xs" />
              </div>

              <template v-if="row.type === 'assistito' && row.booking && isRowPending(row)" #footer>
                <div class="booking-footer-actions">
                  <q-btn
                    unelevated
                    dense
                    no-caps
                    color="positive"
                    icon="check_circle"
                    label="Consegnato"
                    size="sm"
                    class="action-button"
                    :disable="Boolean(store.checkinLoadingId)"
                    @click="openConfirm(row, 'consegnato')"
                  />
                  <q-btn
                    outline
                    dense
                    no-caps
                    color="negative"
                    icon="person_off"
                    label="Non ritira"
                    size="sm"
                    class="action-button"
                    :disable="Boolean(store.checkinLoadingId)"
                    @click="openConfirm(row, 'non_venuto')"
                  />
                </div>
              </template>

              <template #actions>
                <div class="booking-actions">
                  <q-btn
                    v-if="row.fullBooking"
                    flat
                    dense
                    round
                    size="sm"
                    icon="more_vert"
                    aria-label="Altre azioni"
                    class="icon-action"
                  >
                    <q-menu>
                      <q-list>
                        <q-item
                          v-if="canModifyFamilies(row.fullBooking)"
                          clickable
                          v-close-popup
                          @click="openAssociate(row.fullBooking)"
                        >
                          <q-item-section avatar>
                            <q-icon name="edit_note" size="18px" />
                          </q-item-section>
                          <q-item-section>Modifica famiglie</q-item-section>
                        </q-item>
                        <q-item clickable v-close-popup @click="openMessage(row.fullBooking)">
                          <q-item-section avatar>
                            <q-icon name="mail" size="18px" />
                          </q-item-section>
                          <q-item-section>Invia messaggio</q-item-section>
                        </q-item>
                        <q-item
                          v-if="canCancelBooking(row.fullBooking)"
                          clickable
                          v-close-popup
                          @click="openCancelBooking(row.fullBooking)"
                        >
                          <q-item-section avatar>
                            <q-icon name="cancel" size="18px" />
                          </q-item-section>
                          <q-item-section>Annulla prenotazione</q-item-section>
                        </q-item>
                      </q-list>
                    </q-menu>
                  </q-btn>

                  <q-btn
                    v-if="row.outcome === 'consegnato'"
                    outline
                    dense
                    no-caps
                    color="negative"
                    icon="undo"
                    label="Annulla"
                    size="sm"
                    class="action-button"
                    :loading="store.checkinLoadingId === row.booking?.id"
                    :disable="Boolean(store.checkinLoadingId)"
                    @click="confirmUndo(row)"
                  />
                  <q-btn
                    v-else-if="row.type === 'assistito' && !row.booking"
                    unelevated
                    dense
                    no-caps
                    color="primary"
                    icon="inventory_2"
                    label="Registra"
                    aria-label="Registra consegna"
                    size="sm"
                    class="action-button"
                    :disable="Boolean(store.checkinLoadingId) || walkinSaving"
                    @click="openWalkinForRow(row)"
                  />
                  <q-btn
                    v-else-if="row.type === 'unassociated'"
                    unelevated
                    dense
                    no-caps
                    color="primary"
                    icon="link"
                    label="Associa"
                    size="sm"
                    class="action-button"
                    :disable="Boolean(store.checkinLoadingId) || reloadingAssociations"
                    @click="openAssociate(row.fullBooking)"
                  />
                </div>
              </template>
            </EntityCard>
          </div>
        </div>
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
            {{ selectedAction === 'consegnato' ? 'Conferma consegna' : 'Conferma non ritira' }}
          </div>
          <div class="text-body2 text-muted q-mt-xs">
            {{ selectedFamiglia?.referente || 'Famiglia' }}
            <span v-if="selectedFamiglia?.codice"> · {{ selectedFamiglia.codice }}</span>
            <span v-if="selectedBooking?.time"> · ore {{ selectedBooking.time }}</span>
          </div>
        </q-card-section>

        <q-card-section v-if="selectedAction === 'consegnato'" class="q-pt-none">
          <div class="text-body2 text-ink q-mb-md">
            Famiglia:
            <strong>{{ selectedFamiglia?.referente || 'Famiglia' }}</strong>
            <span v-if="selectedFamiglia?.codice"> · {{ selectedFamiglia.codice }}</span>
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
            :label="selectedAction === 'consegnato' ? 'Conferma consegna' : 'Conferma non ritira'"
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
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Dialog, Notify } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import EntityCard from 'src/components/Common/EntityCard.vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import StatusBadge from 'src/components/Staff/StatusBadge.vue'
import MessageDialog from 'src/components/Staff/MessageDialog.vue'
import DateField from 'src/components/Common/DateField.vue'
import { useStaffStore } from 'src/stores/staff'
import { todayISO } from 'src/utils/format'
import {
  distributionAssistitiRows,
  distributionCountsFromRows,
  groupDistributionRowsByTime
} from 'src/utils/staff'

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
const showWithoutBooking = ref(false)
const globalScope = ref('all')
const dayFilter = ref('all')
const dateFieldLabel = computed(() => (date.value === todayISO() ? 'Oggi' : 'Data'))
const confirmOpen = ref(false)
const selectedBooking = ref(null)
const selectedFamiglia = ref(null)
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

const allRows = computed(() => distributionAssistitiRows(store.distribution))
const counts = computed(() => distributionCountsFromRows(allRows.value))
const globalStats = computed(() => {
  if (store.distribution.hasGlobal && store.distribution.global) {
    return store.distribution.global
  }
  const rows = allRows.value
  return {
    assistitiAttivi: rows.filter((row) => row.hasFamily).length,
    ritiratiCiclo: rows.filter((row) => row.ciclo?.esito === 'consegnato').length,
    nonRitiraCiclo: rows.filter((row) => row.ciclo?.esito === 'non_venuto').length,
    senzaNotizie: rows.filter((row) => row.hasFamily && row.ciclo?.mancante).length
  }
})

const walkinOptions = computed(() => {
  const bookedIds = new Set(
    (store.distribution.bookings || [])
      .flatMap((booking) => bookingFamilies(booking).map((famiglia) => famiglia.id))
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

const filteredRows = computed(() => {
  const rows = allRows.value
  const term = search.value.trim().toLowerCase()
  return rows.filter((row) => {
    if (
      globalScope.value === 'ritirati' &&
      !(row.type === 'assistito' && row.ciclo?.esito === 'consegnato')
    ) {
      return false
    }
    if (
      globalScope.value === 'mancanti' &&
      !(row.type === 'assistito' && row.ciclo?.mancante)
    ) {
      return false
    }
    if (onlyPending.value) {
      if (!row.hasBooking || row.outcome) return false
    } else if (dayFilter.value === 'prenotati' && !row.hasBooking) {
      return false
    } else if (dayFilter.value === 'consegnato' && row.outcome !== 'consegnato') {
      return false
    } else if (dayFilter.value === 'non_venuto' && row.outcome !== 'non_venuto') {
      return false
    }
    if (!showWithoutBooking.value && row.type === 'assistito' && !row.hasBooking) {
      return false
    }
    if (!term) return true
    return [
      row.time,
      row.famiglia?.codice,
      row.famiglia?.referente,
      row.assistito?.codice,
      row.assistito?.referente,
      ...(row.volontari || []).flatMap((volunteer) => [volunteer.nome, volunteer.email]),
      row.booking?.volontario?.email,
      row.booking?.volontario?.nome,
      row.booking?.volontario?.cognome,
      row.statusInfo?.label,
      row.ciclo?.mancante ? 'mancante' : '',
      row.ciclo?.esito || '',
      row.hasBooking ? '' : 'senza prenotazione'
    ].some((value) => String(value || '').toLowerCase().includes(term))
  })
})

const groupedRows = computed(() => groupDistributionRowsByTime(filteredRows.value))

function setGlobalScope(value) {
  dayFilter.value = 'all'
  onlyPending.value = false
  if (value === 'all') {
    globalScope.value = 'all'
    showWithoutBooking.value = false
    return
  }
  globalScope.value = globalScope.value === value ? 'all' : value
  showWithoutBooking.value = globalScope.value !== 'all'
}

function setDayFilter(value) {
  onlyPending.value = false
  if (value === 'all') {
    dayFilter.value = 'all'
    return
  }
  dayFilter.value = dayFilter.value === value ? 'all' : value
}

function setOnlyPending(value) {
  onlyPending.value = Boolean(value)
  if (onlyPending.value) {
    showWithoutBooking.value = false
    dayFilter.value = 'all'
  }
}

function setShowWithoutBooking(value) {
  showWithoutBooking.value = Boolean(value)
}

function volontariLabel(row) {
  const names = (row.volontari || []).map((volunteer) => volunteer.nome).filter(Boolean)
  if (names.length) return `Volontari: ${names.join(', ')}`
  if (row.booking?.volontario?.nome || row.booking?.volontario?.email) {
    return `Volontario: ${row.booking.volontario.nome || row.booking.volontario.email}`
  }
  return 'Nessun volontario'
}

const emptyTitle = computed(() => {
  if (search.value) return 'Nessun risultato'
  if (onlyPending.value) return 'Nessuna prenotazione da consegnare'
  if (globalScope.value === 'mancanti') return 'Nessun mancante'
  if (globalScope.value === 'ritirati') return 'Nessun ritirato nella consegna'
  if (dayFilter.value !== 'all') return 'Nessuna prenotazione'
  if (!showWithoutBooking.value) return 'Nessuna prenotazione'
  return 'Nessun assistito'
})

const emptyDescription = computed(() => {
  if (search.value) return 'Prova con un altro codice, referente o volontario.'
  if (onlyPending.value) return 'Tutte le prenotazioni del giorno risultano già gestite.'
  if (dayFilter.value !== 'all' || globalScope.value !== 'all') {
    return 'Nessuna famiglia corrisponde ai filtri selezionati.'
  }
  if (!showWithoutBooking.value) {
    return 'Per questa data non risultano prenotazioni. Attiva “Includi senza prenotazione” per vedere tutte le famiglie attive.'
  }
  return 'Non risultano assistiti attivi.'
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

function isRowPending(row) {
  return Boolean(row?.hasBooking && !row?.outcome)
}

function canModifyFamilies(booking) {
  if (!bookingHasFamily(booking)) return false
  if (!['attiva', 'da_associare'].includes(booking.stato)) return false
  return !bookingFamilies(booking).some((famiglia) => famiglia.consegna)
}

function confirmUndo(row) {
  const booking = row.booking
  const target = row.famiglia?.referente || 'questa famiglia'
  Dialog.create({
    title: booking.walkin ? 'Annullare la consegna?' : 'Annullare il check-in?',
    message: booking.walkin
      ? `La consegna di ${target} verrà annullata e la famiglia tornerà non prenotata.`
      : `La consegna di ${target} verrà annullata e la famiglia tornerà in attesa.`,
    cancel: true,
    persistent: true,
    ok: {
      label: booking.walkin ? 'Annulla consegna' : 'Annulla check-in',
      color: 'negative',
      unelevated: true
    }
  }).onOk(async () => {
    const success = await store.undoCheckin(booking.id, row.famiglia?.id || null)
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
  if (!['attiva', 'da_associare'].includes(booking.stato)) return false
  return !bookingFamilies(booking).some((famiglia) => famiglia.consegna)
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

function openWalkinForRow(row) {
  if (!row?.assistito?.id) return
  openWalkin()
  walkinAssistitoId.value = row.assistito.id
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

function openConfirm(row, action) {
  if (!row?.famiglia?.id) return
  store.clearCheckinError()
  selectedBooking.value = row.booking
  selectedFamiglia.value = row.famiglia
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
  selectedFamiglia.value = null
  store.clearCheckinError()
}

async function confirmCheckin() {
  if (!selectedBooking.value || !selectedFamiglia.value?.id) return

  const success = await store.checkin({
    bookingId: selectedBooking.value.id,
    esito: selectedAction.value,
    motivo: motivo.value.trim() || null,
    assistitoId: selectedFamiglia.value.id,
    ritiratoDa: ritiratoDa.value.trim() || null,
    delegato: delegato.value
  })
  if (!success) return
  Notify.create({
    type: 'positive',
    message:
      selectedAction.value === 'consegnato'
        ? 'Consegna registrata.'
        : 'Non ritira registrato.'
  })
  confirmOpen.value = false
  selectedBooking.value = null
  selectedFamiglia.value = null
}

watch(date, (value) => {
  if (!value) return
  localStorage.setItem(DISTRIBUTION_DATE_KEY, value)
  if (route.query.date !== value) {
    router.replace({ query: { ...route.query, date: value } })
  }
  store.loadDistribution(value)
})

let lastAutoRefresh = 0

function autoRefresh() {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
  const now = Date.now()
  if (now - lastAutoRefresh < 5000) return
  lastAutoRefresh = now
  reloadAssociations()
}

onMounted(() => {
  store.loadDistribution(date.value)
  if (!store.assistiti.length) store.loadAssistiti()
  window.addEventListener('focus', autoRefresh)
  document.addEventListener('visibilitychange', autoRefresh)
})

onBeforeUnmount(() => {
  window.removeEventListener('focus', autoRefresh)
  document.removeEventListener('visibilitychange', autoRefresh)
})
</script>

<style scoped>
.booking-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex: 0 0 auto;
  gap: 6px;
}

.action-button {
  min-width: 112px;
  min-height: 44px;
  border-radius: 10px;
  padding: 0 10px;
}

.booking-family {
  overflow-wrap: anywhere;
}

.distribution-toolbar {
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-bottom: 10px;
}

.distribution-date-row {
  gap: 4px;
  margin: 0;
}

.distribution-date {
  width: 190px;
}

.distribution-toggles {
  flex-wrap: wrap;
  gap: 2px 10px;
}

.distribution-toggle {
  margin-left: 0;
  font-size: 0.82rem;
}

.distribution-toggle :deep(.q-toggle__label) {
  font-size: 0.82rem;
}

.distribution-summary-card {
  padding: 12px;
}

.summary-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-size: 0.85rem;
  color: var(--banco-muted);
  margin-top: 8px;
}

.summary-row--day {
  margin-top: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--banco-border);
}

.count-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 4px 8px;
}

.count-item :deep(.q-btn__content) {
  gap: 6px;
  flex-wrap: nowrap;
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

.count-item--active {
  background: var(--banco-primary-soft);
  border-radius: 10px;
}

.distribution-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.booking-footer-actions {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}

.booking-footer-actions .action-button {
  flex: 1 1 0;
  min-width: 0;
}

.booking-meta-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  margin-top: 2px;
}

.booking-meta-line :deep(.q-badge),
.booking-meta-line :deep(.status-badge) {
  font-size: 10px;
  padding: 2px 6px;
}

.booking-volunteers {
  min-width: 0;
  overflow-wrap: anywhere;
}

.time-group {
  margin-bottom: 10px;
}

.time-group__header {
  padding-left: 2px;
}

.time-group__time {
  font-size: 1.05rem;
}

@media (max-width: 599px) {
  .distribution-page {
    padding: 8px !important;
  }

  .distribution-toolbar {
    flex-wrap: nowrap;
    align-items: center;
    margin-bottom: 6px;
    gap: 4px;
  }

  .distribution-date-row {
    flex: 0 1 auto;
    min-width: 0;
    gap: 0;
  }

  .distribution-date {
    width: 168px;
    min-width: 0;
  }

  .distribution-refresh {
    width: 44px;
    min-width: 44px;
    min-height: 44px;
  }

  .distribution-date :deep(.q-field__control) {
    padding-right: 4px;
  }

  .distribution-toggles {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    flex-wrap: nowrap;
    width: auto;
    flex: 0 0 auto;
    gap: 0;
  }

  .distribution-toggle {
    min-height: 30px;
    margin-left: 0;
    font-size: 0.7rem;
  }

  .distribution-toggle :deep(.q-toggle__label) {
    font-size: 0.7rem;
    line-height: 1.1;
  }

  .distribution-summary-card {
    padding: 8px;
    margin-bottom: 8px !important;
  }

  .summary-row {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px;
    margin-top: 6px;
    font-size: 0.72rem;
  }

  .summary-row--day {
    margin-top: 4px;
    padding-top: 5px;
  }

  .count-item {
    width: 100%;
    min-width: 0;
    min-height: 32px;
    padding: 3px 4px;
    align-items: center;
    justify-content: flex-start;
  }

  .count-item :deep(.q-btn__content) {
    flex-direction: row;
    align-items: baseline;
    justify-content: flex-start;
    flex-wrap: nowrap;
    gap: 3px;
    width: 100%;
    min-width: 0;
  }

  .count-dot {
    display: none;
  }

  .count-label {
    min-width: 0;
    white-space: normal;
    text-align: left;
    font-size: 0.64rem;
    line-height: 1.05;
    overflow-wrap: anywhere;
  }

  .count-value {
    flex: 0 0 auto;
    font-size: 0.95rem;
    line-height: 1.05;
  }

  .time-group {
    margin-bottom: 8px;
  }

  .time-group__header {
    margin-bottom: 2px !important;
  }

  .time-group__time {
    font-size: 0.95rem;
  }

  .booking-card :deep(.entity-card__section) {
    padding: 10px 12px;
    gap: 8px;
  }

  .booking-card :deep(.entity-card__title) {
    font-size: 0.95rem;
  }

  .booking-actions {
    gap: 4px;
  }

  .action-button {
    min-width: 96px;
    padding: 0 8px;
  }
}
</style>
