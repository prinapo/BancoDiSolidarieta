<template>
  <q-card class="banco-card day-picker q-pa-md q-mb-md" aria-labelledby="day-picker-title">
    <div class="row items-start justify-between q-col-gutter-sm q-mb-sm">
      <div class="col">
        <h2 id="day-picker-title" class="text-h6 text-primary q-my-none">
          Scegli il giorno
        </h2>
        <p class="text-caption text-muted q-mb-none">
          Appuntamenti disponibili nei prossimi 10 giorni.
        </p>
      </div>
      <q-btn
        flat
        round
        color="primary"
        icon="refresh"
        aria-label="Aggiorna gli appuntamenti"
        :loading="loading"
        @click="$emit('refresh')"
      />
    </div>

    <div v-if="loading && !days.length" class="day-grid" aria-hidden="true">
      <q-skeleton v-for="n in 4" :key="n" height="82px" class="day-skeleton" />
    </div>

    <div v-else-if="!days.length" class="empty-state">
      <q-icon name="event_busy" size="34px" class="text-muted" aria-hidden="true" />
      <div class="text-body1 text-weight-medium q-mt-sm">
        Nessun appuntamento disponibile
      </div>
      <p class="text-body2 text-muted q-mb-none">
        Non ci sono giorni prenotabili nei prossimi 10 giorni. Riprova più tardi.
      </p>
      <q-btn
        outline
        no-caps
        color="primary"
        icon="refresh"
        label="Aggiorna"
        class="q-mt-md"
        @click="$emit('refresh')"
      />
    </div>

    <div v-else class="day-grid" role="group" aria-label="Giorni disponibili">
      <q-btn
        v-for="day in days"
        :key="day.date"
        class="day-btn"
        :class="{ 'day-btn--selected': day.date === selectedDate }"
        no-caps
        unelevated
        :color="day.date === selectedDate ? 'primary' : 'white'"
        :text-color="day.date === selectedDate ? 'white' : 'primary'"
        :aria-pressed="day.date === selectedDate ? 'true' : 'false'"
        :aria-label="`${dayLabel(day)}: ${availableSlotLabel(day)}`"
        @click="$emit('select', day)"
      >
        <span class="day-btn__content">
          <span class="day-btn__label">{{ dayLabel(day) }}</span>
          <span class="day-btn__meta">{{ availableSlotLabel(day) }}</span>
        </span>
      </q-btn>
    </div>
  </q-card>
</template>

<script setup>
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
  border: 1px solid var(--banco-primary-soft);
  border-radius: 14px;
  box-shadow: none;
  white-space: normal;
}

.day-btn :deep(.q-btn__content) {
  display: block;
  width: 100%;
  text-align: left;
}

.day-btn__content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  width: 100%;
}

.day-btn__label {
  font-size: 0.92rem;
  font-weight: 600;
  line-height: 1.25;
}

.day-btn__meta {
  font-size: 0.76rem;
  line-height: 1.3;
  opacity: 0.9;
}

.day-btn--selected {
  border-color: var(--banco-primary);
  box-shadow: 0 8px 20px var(--banco-shadow-sm);
}

.day-btn:focus-visible {
  outline: 3px solid var(--banco-accent);
  outline-offset: 2px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 12px 4px 4px;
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
    font-size: 0.84rem;
  }

  .day-btn__meta {
    font-size: 0.72rem;
  }
}
</style>
