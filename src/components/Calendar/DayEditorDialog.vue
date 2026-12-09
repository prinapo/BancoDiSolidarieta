<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card class="day-editor" style="width: min(560px, 94vw); max-height: 88vh">
      <q-card-section class="q-pb-none">
        <div class="row items-start justify-between no-wrap q-gutter-sm">
          <div>
            <div class="text-h6 text-primary">{{ formatDateLong(date) }}</div>
            <div class="text-caption text-muted">Crea o modifica gli elementi del giorno.</div>
          </div>
          <q-btn flat round dense icon="close" aria-label="Chiudi" v-close-popup />
        </div>
      </q-card-section>

      <q-card-section class="day-editor__body">
        <q-banner v-if="bookingsCount" class="banco-warning-banner q-mb-md" rounded>
          <div class="text-body2 text-weight-bold">
            {{ bookingsCount }} {{ bookingsCount === 1 ? 'prenotazione attiva' : 'prenotazioni attive' }}
          </div>
          <div class="text-caption">
            Per annullare o spostare la consegna, gestisci prima le prenotazioni del giorno.
          </div>
          <template #action>
            <q-btn
              flat
              dense
              no-caps
              color="warning"
              label="Vai alle prenotazioni"
              :to="`/distribuzione?date=${date}`"
            />
          </template>
        </q-banner>

        <div class="row q-gutter-sm q-mb-md">
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="add"
            label="Nuovo evento"
            @click="openEvent()"
          />
          <q-btn
            outline
            no-caps
            color="primary"
            icon="event_busy"
            label="Nuova eccezione"
            :disable="Boolean(bookingsCount)"
            @click="openException()"
          />
        </div>

        <div class="text-subtitle2 text-primary text-weight-bold q-mb-xs">Eventi</div>
        <div v-if="!dayEvents.length" class="text-caption text-muted q-mb-md">
          Nessun evento in questo giorno.
        </div>
        <div v-else class="q-gutter-sm q-mb-md">
          <div
            v-for="item in dayEvents"
            :key="item.id"
            class="event-row"
            :style="{ borderLeftColor: eventColor(item) }"
          >
            <div class="row items-start justify-between q-gutter-sm no-wrap">
              <div style="min-width: 0">
                <div class="row items-center q-gutter-xs">
                  <span class="event-dot" :style="{ background: eventColor(item) }" />
                  <span class="text-subtitle2 text-weight-medium text-ink">{{ item.titolo }}</span>
                </div>
                <div class="text-caption text-muted q-mt-xs">
                  {{ item.ora_inizio }}<span v-if="item.ora_fine">–{{ item.ora_fine }}</span>
                  <span v-if="item.luogo"> · {{ item.luogo }}</span>
                  · {{ item.iscritti }} {{ item.iscritti === 1 ? 'iscritto' : 'iscritti' }}
                </div>
              </div>
              <q-btn
                flat
                dense
                no-caps
                color="primary"
                icon="edit"
                label="Modifica"
                @click="openEvent(item)"
              />
            </div>
          </div>
        </div>

        <div class="text-subtitle2 text-primary text-weight-bold q-mb-xs">Eccezioni</div>
        <div v-if="!dayExceptions.length" class="text-caption text-muted">
          Nessuna eccezione in questo giorno.
        </div>
        <div v-else class="column q-gutter-sm">
          <div v-for="item in dayExceptions" :key="item.id" class="eccezione-row">
            <div class="row items-center justify-between q-gutter-sm no-wrap">
              <div class="row items-center q-gutter-sm">
                <q-badge rounded :class="exceptionTypeInfo(item.tipo).classes">
                  {{ exceptionTypeInfo(item.tipo).label }}
                </q-badge>
                <span class="text-body2 text-ink">{{ formatDate(item.occurrenceDate) }}</span>
              </div>
              <q-btn
                flat
                dense
                no-caps
                color="primary"
                icon="edit"
                label="Modifica"
                @click="openException(item)"
              />
            </div>
            <div v-if="item.newStart || item.newEnd" class="text-caption text-muted q-mt-xs">
              Nuovo orario: {{ item.newStart || '—' }}–{{ item.newEnd || '—' }}
            </div>
            <div v-if="item.note" class="text-caption text-muted q-mt-xs">{{ item.note }}</div>
          </div>
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>

  <EventDialog v-model="eventDialogOpen" :date="date" :event="selectedEvent" />

  <ExceptionDialog
    v-model="exceptionDialogOpen"
    :date="date"
    :exception="selectedException"
    :bookings-count="bookingsCount"
  />
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useStaffStore } from 'src/stores/staff'
import { formatDate, formatDateLong } from 'src/utils/format'
import { eventColor } from 'src/utils/theme'
import { exceptionTypeInfo } from 'src/utils/events'
import EventDialog from 'src/components/Calendar/EventDialog.vue'
import ExceptionDialog from 'src/components/Calendar/ExceptionDialog.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  date: { type: String, required: true }
})

defineEmits(['update:modelValue'])

const store = useStaffStore()

const dayEvents = computed(() =>
  [...store.events]
    .filter((event) => event.data === props.date)
    .sort((first, second) => String(first.ora_inizio).localeCompare(String(second.ora_inizio)))
)

const dayExceptions = computed(() =>
  store.calendar.eccezioni.filter(
    (exception) =>
      exception.occurrenceDate === props.date || exception.newDate === props.date
  )
)

const bookingsCount = computed(() => Number(store.calendar.bookingsByDate?.[props.date] || 0))

const eventDialogOpen = ref(false)
const selectedEvent = ref(null)
const exceptionDialogOpen = ref(false)
const selectedException = ref(null)

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    store.clearEventError()
    store.clearEccezioneError()
    store.loadEvents()
    store.loadCalendar()
  }
)

function openEvent(event = null) {
  selectedEvent.value = event
  eventDialogOpen.value = true
}

function openException(exception = null) {
  selectedException.value = exception
  exceptionDialogOpen.value = true
}
</script>

<style scoped>
.day-editor__body {
  overflow: auto;
}

.event-row,
.eccezione-row {
  border: 1px solid var(--banco-border);
  border-radius: 14px;
  padding: 10px 12px;
  background: var(--banco-surface);
}

.event-row {
  border-left: 5px solid var(--banco-primary);
}

.event-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}
</style>
