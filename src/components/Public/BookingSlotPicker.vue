<template>
  <q-card class="banco-card slot-picker q-mb-md" aria-labelledby="slot-picker-title">
    <h2 id="slot-picker-title" class="text-h6 text-primary q-my-none q-mb-sm">
      {{ pickerTitle }}
    </h2>

    <div
      v-if="loading && !day.slots.length"
      class="booking-grid public-square-grid"
      aria-hidden="true"
    >
      <q-skeleton v-for="n in 14" :key="n" type="rect" class="slot-skeleton" />
    </div>

    <div v-else-if="!day.slots.length" class="empty-state">
      <q-icon name="schedule" size="32px" class="text-muted" aria-hidden="true" />
      <div class="text-body1 text-weight-medium q-mt-sm">
        Nessun orario in questo giorno
      </div>
      <p class="text-body2 text-muted q-mb-none">
        Scegli un altro giorno dal calendario.
      </p>
    </div>

    <div
      v-else
      class="booking-grid public-square-grid"
      role="group"
      aria-label="Orari disponibili"
    >
      <q-btn
        v-for="slot in day.slots"
        :key="slot.time"
        class="slot-button public-square-cell"
        :class="{
          'slot-button--mine': isMine(slot),
          'slot-button--full': !isSlotAvailable(slot) && !isMine(slot)
        }"
        no-caps
        unelevated
        :disable="!isSlotAvailable(slot) && !isMine(slot)"
        :color="isMine(slot) ? 'accent' : isSlotAvailable(slot) ? 'primary' : 'surface-alt'"
        :text-color="isMine(slot) ? 'ink' : isSlotAvailable(slot) ? 'white' : 'muted'"
        :aria-label="slotAriaLabel(slot)"
        @click="handleSlot(slot)"
      >
        <span class="slot-time">{{ slot.time }}</span>
      </q-btn>
    </div>

    <div class="slot-legend" aria-hidden="true">
      <span><span class="legend-dot legend-dot--free"></span>Disponibile</span>
      <span><span class="legend-dot legend-dot--full"></span>Non disponibile</span>
      <span><span class="legend-dot legend-dot--mine"></span>La tua prenotazione</span>
    </div>
  </q-card>
</template>

<script setup>
import { computed } from 'vue'
import {
  isSameBooking,
  isSlotAvailable,
  slotPickerTitle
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

const emit = defineEmits(['select', 'cancel'])

const pickerTitle = computed(() => slotPickerTitle(props.day))

function isMine(slot) {
  return isSameBooking(props.currentBooking, props.day.date, slot.time)
}

function handleSlot(slot) {
  if (isMine(slot)) {
    emit('cancel', slot)
    return
  }
  if (isSlotAvailable(slot)) emit('select', slot)
}

function slotAriaLabel(slot) {
  if (isMine(slot)) return `${slot.time}, la tua prenotazione. Tocca per annullare.`
  if (!isSlotAvailable(slot)) return `${slot.time}, non disponibile`
  return `${slot.time}, disponibile`
}
</script>

<style scoped>
.slot-picker {
  padding: 16px;
}

.slot-skeleton {
  width: 100%;
  height: auto !important;
  min-height: 44px;
  aspect-ratio: 1 / 1;
  border-radius: 12px;
}

.slot-button {
  padding: 0;
}

.slot-button :deep(.q-btn__content) {
  width: 100%;
  justify-content: center;
}

.slot-button.q-btn--disabled {
  opacity: 1;
}

.slot-button.bg-primary {
  border-color: var(--banco-primary);
}

.slot-button.bg-accent {
  border-color: var(--banco-accent);
}

.slot-button--full {
  box-shadow: inset 0 0 0 1px var(--banco-border);
}

.slot-button--mine {
  box-shadow: 0 0 0 2px var(--banco-accent) inset;
}

.slot-button:focus-visible {
  outline: 3px solid var(--banco-accent);
  outline-offset: 2px;
}

.slot-time {
  font-size: 0.95rem;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}

.slot-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 2px solid var(--banco-accent-15);
  font-size: 0.76rem;
  color: var(--banco-muted);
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
  background: var(--banco-primary);
}

.legend-dot--full {
  background: var(--banco-surface-alt);
  box-shadow: inset 0 0 0 1px var(--banco-border);
}

.legend-dot--mine {
  background: var(--banco-accent);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 8px 4px;
}

@media (max-width: 599px) {
  .slot-picker {
    padding: 10px;
  }

  .slot-skeleton {
    border-radius: 8px;
  }

  .slot-time {
    font-size: 0.8rem;
  }
}
</style>
