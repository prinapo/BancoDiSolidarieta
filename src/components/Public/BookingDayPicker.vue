<template>
  <q-card class="banco-card day-picker q-mb-md" aria-labelledby="day-picker-title">
    <div class="day-picker__header q-mb-md">
      <div class="col">
        <h2 id="day-picker-title" class="public-section-title">
          Scegli il giorno
        </h2>
        <p class="public-meta q-mb-none q-mt-xs">
          Appuntamenti disponibili nei prossimi 10 giorni.
        </p>
      </div>
      <q-btn
        flat
        round
        class="day-picker__refresh text-primary-strong banco-touch-target"
        icon="refresh"
        aria-label="Aggiorna gli appuntamenti"
        :loading="loading"
        @click="$emit('refresh')"
      />
    </div>

    <div v-if="loading && !days.length" class="day-grid" aria-hidden="true">
      <q-skeleton v-for="n in 4" :key="n" height="82px" class="day-skeleton" />
    </div>

    <EmptyState
      v-else-if="!days.length"
      icon="event_busy"
      title="Nessun appuntamento disponibile"
      description="Non ci sono giorni prenotabili nei prossimi 10 giorni. Riprova più tardi."
      action-label="Aggiorna"
      action-icon="refresh"
      @action="$emit('refresh')"
    />

    <div v-else class="day-grid" role="group" aria-label="Giorni disponibili">
      <q-btn
        v-for="day in days"
        :key="day.date"
        class="day-btn"
        :class="{ 'day-btn--selected': day.date === selectedDate }"
        no-caps
        unelevated
        :aria-pressed="day.date === selectedDate ? 'true' : 'false'"
        :aria-label="`${dayLabel(day)}: ${availableSlotLabel(day)}`"
        @click="$emit('select', day)"
      >
        <span class="day-btn__content">
          <span class="day-btn__top">
            <span class="day-btn__label">{{ dayLabel(day) }}</span>
            <q-icon
              v-if="day.date === selectedDate"
              name="check_circle"
              size="18px"
              class="day-btn__check"
              aria-hidden="true"
            />
          </span>
          <span class="day-btn__meta">{{ availableSlotLabel(day) }}</span>
        </span>
      </q-btn>
    </div>
  </q-card>
</template>

<script setup>
import EmptyState from 'src/components/Staff/EmptyState.vue'
import { availableSlotLabel, dayLabel } from './publicBookingUtils'

defineProps({
  days: {
    type: Array,
    default: () => []
  },
  selectedDate: {
    type: String,
    default: ''
  },
  loading: {
    type: Boolean,
    default: false
  }
})

defineEmits(['select', 'refresh'])
</script>

<style scoped>
.day-picker {
  padding: 16px;
}

.day-picker__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.day-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 10px;
}

.day-skeleton {
  border-radius: 14px;
}

.day-btn {
  min-height: 82px;
  padding: 10px 12px;
  border: 1px solid var(--banco-border);
  border-radius: 14px;
  background: var(--banco-surface);
  color: var(--banco-ink);
  box-shadow: none;
  white-space: normal;
}

.day-btn:not(.day-btn--selected):hover {
  border-color: var(--banco-primary);
  background: var(--banco-primary-soft);
  color: var(--banco-primary-strong);
}

.day-btn :deep(.q-btn__content) {
  display: block;
  width: 100%;
  text-align: left;
}

.day-btn__content {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  width: 100%;
  min-width: 0;
}

.day-btn__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
}

.day-btn__label {
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.day-btn__check {
  flex: 0 0 auto;
}

.day-btn__meta {
  color: var(--banco-muted);
  font-size: 0.875rem;
  line-height: 1.3;
}

.day-btn--selected {
  border-color: var(--banco-primary);
  background: var(--banco-primary);
  color: var(--banco-on-primary);
}

.day-btn--selected .day-btn__meta,
.day-btn--selected .day-btn__check {
  color: var(--banco-on-primary);
}

.day-btn:focus-visible {
  outline: 3px solid var(--banco-primary);
  outline-offset: 2px;
}

@media (min-width: 600px) {
  .day-picker {
    padding: 20px;
  }
}

@media (max-width: 599px) {
  .day-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .day-btn {
    min-height: 78px;
    padding: 9px 10px;
  }

  .day-btn__label {
    font-size: 0.875rem;
  }

  .day-btn__meta {
    font-size: 0.875rem;
  }
}
</style>
