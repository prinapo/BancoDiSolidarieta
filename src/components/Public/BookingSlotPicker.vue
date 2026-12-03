<template>
  <q-card class="banco-card slot-picker q-pa-md q-mb-md" aria-labelledby="slot-picker-title">
    <div class="q-mb-sm">
      <h2 id="slot-picker-title" class="text-h6 text-teal-10 q-my-none">
        Scegli l'orario
      </h2>
      <p class="text-caption text-grey-7 q-mb-none">
        {{ dayLabel(day) }} · slot da 5 minuti · posti indicati per orario
      </p>
    </div>

    <div v-if="loading && !day.slots.length" class="booking-grid" aria-hidden="true">
      <q-skeleton v-for="n in 8" :key="n" height="72px" class="slot-skeleton" />
    </div>

    <div v-else-if="!day.slots.length" class="empty-state">
      <q-icon name="schedule" size="32px" color="grey-6" aria-hidden="true" />
      <div class="text-body1 text-weight-medium q-mt-sm">
        Nessun orario in questo giorno
      </div>
      <p class="text-body2 text-grey-7 q-mb-none">
        Scegli un altro giorno dal calendario.
      </p>
    </div>

    <div v-else class="booking-grid" role="group" aria-label="Orari disponibili">
      <div v-for="slot in day.slots" :key="slot.time" class="slot-item">
        <q-btn
          class="slot-button full-width"
          :class="{
            'slot-button--full': !isSlotAvailable(slot) && !isMine(slot),
            'slot-button--mine': isMine(slot)
          }"
          no-caps
          unelevated
          :disable="!isSlotAvailable(slot) || isMine(slot)"
          :color="isMine(slot) ? 'amber-2' : isSlotAvailable(slot) ? 'teal-9' : 'grey-4'"
          :text-color="isMine(slot) ? 'grey-10' : isSlotAvailable(slot) ? 'white' : 'grey-9'"
          :aria-label="slotAriaLabel(slot)"
          @click="$emit('select', slot)"
        >
          <span class="slot-content">
            <span class="slot-time">{{ slot.time }}</span>
            <span class="slot-cap">{{ slotBooked(slot) }}/{{ slotMax(slot) }} posti</span>
            <span v-if="isMine(slot)" class="slot-state">Tua prenotazione</span>
            <span v-else-if="!isSlotAvailable(slot)" class="slot-state">
              {{ slotStateLabel(slot) }}
            </span>
          </span>
        </q-btn>

        <div
          v-if="!isSlotAvailable(slot) && !isMine(slot) && suggestions(slot).length"
          class="slot-suggestions"
        >
          <q-btn
            v-for="suggestion in suggestions(slot)"
            :key="suggestion.time"
            flat
            dense
            no-caps
            color="teal-9"
            :label="suggestion.position === 'previous' ? `← ${suggestion.time}` : `${suggestion.time} →`"
            :aria-label="`Vai allo slot ${suggestion.time}`"
            :title="suggestion.position === 'previous' ? 'Slot precedente disponibile' : 'Slot successivo disponibile'"
            @click="$emit('select', suggestion)"
          />
        </div>
      </div>
    </div>

    <div class="slot-legend" aria-hidden="true">
      <span><span class="legend-dot legend-dot--free"></span>Disponibile</span>
      <span><span class="legend-dot legend-dot--full"></span>Pieno</span>
      <span><span class="legend-dot legend-dot--mine"></span>La tua prenotazione</span>
    </div>
  </q-card>
</template>

<script setup>
import {
  adjacentAvailableSlots,
  dayLabel,
  isSameBooking,
  isSlotAvailable,
  slotBooked,
  slotMax
} from './publicBookingUtils'

const props = defineProps({
  day: {
    type: Object,
    required: true
  },
  currentBooking: {
    type: Object,
    default: null
  },
  loading: {
    type: Boolean,
    default: false
  }
})

defineEmits(['select'])

function isMine(slot) {
  return isSameBooking(props.currentBooking, props.day.date, slot.time)
}

function suggestions(slot) {
  return adjacentAvailableSlots(props.day.slots, slot)
}

function slotAriaLabel(slot) {
  const capacity = `${slotBooked(slot)} posti occupati su ${slotMax(slot)}`
  if (isMine(slot)) return `${slot.time}, ${capacity}, la tua prenotazione`
  if (!isSlotAvailable(slot)) {
    const state = slotBooked(slot) >= slotMax(slot) ? 'pieno' : 'non disponibile'
    return `${slot.time}, ${capacity}, ${state}`
  }
  return `${slot.time}, ${capacity}, disponibile`
}

function slotStateLabel(slot) {
  return slotBooked(slot) >= slotMax(slot) ? 'Pieno' : 'Non disp.'
}
</script>

<style scoped>
.booking-grid {
  grid-template-columns: repeat(auto-fill, minmax(108px, 1fr));
  gap: 8px;
}

.slot-skeleton {
  border-radius: 12px;
}

.slot-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.slot-button {
  min-height: 72px;
  border-radius: 12px;
  padding: 6px 4px;
}

.slot-button :deep(.q-btn__content) {
  display: block;
  width: 100%;
}

.slot-button.q-btn--disabled {
  opacity: 0.88;
}

.slot-button--full {
  box-shadow: inset 0 0 0 1px #d1d5db;
}

.slot-button--mine {
  box-shadow: 0 0 0 2px #f59e0b inset;
}

.slot-button:focus-visible {
  outline: 3px solid var(--banco-accent);
  outline-offset: 2px;
}

.slot-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  width: 100%;
}

.slot-time {
  font-size: 1.02rem;
  font-weight: 700;
  line-height: 1.15;
}

.slot-cap {
  font-size: 0.72rem;
  line-height: 1.2;
}

.slot-state {
  font-size: 0.62rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.slot-suggestions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0 2px;
  min-height: 28px;
}

.slot-suggestions :deep(.q-btn) {
  min-height: 28px;
  padding: 0 5px;
  font-size: 0.72rem;
}

.slot-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 2px solid #f59e0b26;
  font-size: 0.76rem;
  color: #4b5563;
}

.legend-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 5px;
  border-radius: 50%;
  vertical-align: middle;
}

.legend-dot--free {
  background: #0f766e;
}

.legend-dot--full {
  background: #cbd5e1;
}

.legend-dot--mine {
  background: #f59e0b;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 8px 4px;
}

@media (max-width: 599px) {
  .booking-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }

  .slot-button {
    min-height: 68px;
  }
}
</style>
