<template>
  <q-card
    class="banco-card slot-picker q-mb-md"
    :aria-busy="loading ? 'true' : 'false'"
    aria-labelledby="slot-picker-title"
  >
    <div class="q-mb-md">
      <h2 id="slot-picker-title" class="public-section-title">
        Scegli l'orario
      </h2>
      <p class="public-meta q-mb-none q-mt-xs">
        {{ dayLabel(day) }} · slot da 3 minuti
      </p>
    </div>

    <div v-if="loading && !day.slots.length" class="booking-grid" aria-hidden="true">
      <q-skeleton v-for="n in 14" :key="n" height="56px" class="slot-skeleton" />
    </div>

    <EmptyState
      v-else-if="!day.slots.length"
      icon="schedule"
      title="Nessun orario in questo giorno"
      description="Scegli un altro giorno dal calendario."
    />

    <div v-else class="booking-grid" role="group" aria-label="Orari disponibili">
      <q-btn
        v-for="slot in day.slots"
        :key="slot.time"
        class="slot-button"
        :class="{
          'slot-button--mine': isMine(slot),
          'slot-button--full': !isSlotAvailable(slot) && !isMine(slot)
        }"
        no-caps
        unelevated
        :disable="!isSlotAvailable(slot) && !isMine(slot)"
        :aria-label="slotAriaLabel(slot)"
        :aria-pressed="isMine(slot) ? 'true' : 'false'"
        @click="handleSlot(slot)"
      >
        <span class="slot-button__content">
          <q-icon
            v-if="isMine(slot)"
            name="check_circle"
            size="16px"
            class="slot-button__check"
            aria-hidden="true"
          />
          <span class="slot-time">{{ slot.time }}</span>
        </span>
      </q-btn>
    </div>

    <div class="slot-legend public-meta">
      <span class="slot-legend__item">
        <span class="legend-swatch legend-swatch--free" aria-hidden="true" /> Disponibile
      </span>
      <span class="slot-legend__item">
        <span class="legend-swatch legend-swatch--full" aria-hidden="true" /> Non disponibile
      </span>
      <span class="slot-legend__item">
        <q-icon
          name="check_circle"
          size="14px"
          class="legend-check"
          aria-hidden="true"
        />
        La tua prenotazione
      </span>
    </div>
  </q-card>
</template>

<script setup>
import EmptyState from 'src/components/Staff/EmptyState.vue'
import { dayLabel, isSameBooking, isSlotAvailable } from './publicBookingUtils'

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

.booking-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 8px;
}

.slot-skeleton {
  border-radius: 12px;
}

.slot-button {
  min-height: 56px;
  padding: 8px 10px;
  border: 1px solid var(--banco-border-interactive);
  border-radius: 12px;
  background: var(--banco-surface);
  color: var(--banco-ink);
  box-shadow: none;
}

.slot-button:not(.q-btn--disabled):hover {
  border-color: var(--banco-primary);
  background: var(--banco-primary-soft);
  color: var(--banco-primary-strong);
}

.slot-button:focus-visible {
  outline: 3px solid var(--banco-primary);
  outline-offset: 2px;
}

.slot-button :deep(.q-btn__content) {
  width: 100%;
}

.slot-button.q-btn--disabled {
  opacity: 1;
}

.slot-button--full {
  border-color: var(--banco-border-interactive);
  background: var(--banco-surface-alt);
  color: var(--banco-muted);
}

.slot-button--mine {
  border: 2px solid var(--banco-accent);
  background: var(--banco-accent-soft);
  color: var(--banco-ink);
  padding: 7px 9px;
  box-shadow: none;
}

.slot-button--mine:not(.q-btn--disabled):hover {
  border-color: var(--banco-accent);
  background: var(--banco-accent-soft);
  color: var(--banco-ink);
}

.slot-button__content {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
}

.slot-button__check {
  flex: 0 0 auto;
  color: var(--banco-accent);
}

.slot-time {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.slot-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--banco-border);
}

.slot-legend__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legend-swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  flex: 0 0 auto;
  border-radius: 4px;
}

.legend-swatch--free {
  border: 2px solid var(--banco-primary);
  background: var(--banco-surface);
}

.legend-swatch--full {
  border: 1px solid var(--banco-border-interactive);
  background: var(--banco-surface-alt);
}

.legend-check {
  flex: 0 0 auto;
  color: var(--banco-accent);
}

@media (min-width: 600px) {
  .slot-picker {
    padding: 20px;
  }

  .booking-grid {
    grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  }
}
</style>
