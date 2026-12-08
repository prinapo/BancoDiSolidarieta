<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    aria-labelledby="confirm-booking-title"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card class="confirm-card">
      <q-card-section>
        <div class="row items-center no-wrap">
          <q-icon
            name="event_available"
            color="primary"
            size="28px"
            class="q-mr-sm"
            aria-hidden="true"
          />
          <h2 id="confirm-booking-title" class="text-h6 text-primary q-my-none">
            Conferma la prenotazione
          </h2>
        </div>
        <p class="text-body2 text-muted q-mt-sm q-mb-none">
          Controlla i dati prima di confermare.
        </p>
      </q-card-section>

      <q-separator />

      <q-card-section>
        <dl class="summary-list">
          <div class="summary-row">
            <dt>Giorno</dt>
            <dd>{{ dayLabel }}</dd>
          </div>
          <div class="summary-row">
            <dt>Ora</dt>
            <dd>{{ slotRangeLabel(bookingSlot) }}</dd>
          </div>
          <div class="summary-row">
            <dt>{{ assistiti.length > 1 ? 'Famiglie' : 'Assistito' }}</dt>
            <dd>
              <template v-if="assistiti.length > 1">
                <div v-for="item in assistiti" :key="item.codice || item.id">
                  {{ assistitoLabel(item) }}
                </div>
              </template>
              <template v-else>
                {{ assistitoLabel(assistito) || 'Famiglia da associare al ritiro' }}
              </template>
            </dd>
          </div>
        </dl>

        <q-banner
          v-if="existingBooking"
          class="bg-warning-soft text-warning-strong q-mt-md"
          rounded
          role="status"
        >
          <template #avatar>
            <q-icon name="swap_horiz" aria-hidden="true" />
          </template>
          Hai già una prenotazione attiva. Confermando, quella precedente verrà
          cancellata e la nuova sarà attiva.
        </q-banner>

        <q-banner v-if="error" class="banco-error-banner q-mt-md" rounded role="alert">
          <template #avatar>
            <q-icon name="error_outline" aria-hidden="true" />
          </template>
          {{ error }}
        </q-banner>
      </q-card-section>

      <q-card-actions align="right" class="q-pa-md q-gutter-sm">
        <q-btn
          flat
          no-caps
          class="text-muted"
          label="Indietro"
          :disable="loading"
          @click="$emit('update:modelValue', false)"
        />
        <q-btn
          unelevated
          no-caps
          color="primary"
          label="Conferma prenotazione"
          icon-right="check"
          :loading="loading"
          :disable="loading"
          @click="$emit('confirm')"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { assistitoLabel, slotRangeLabel } from './publicBookingUtils'

defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  dayLabel: {
    type: String,
    default: ''
  },
  bookingSlot: {
    type: Object,
    default: null
  },
  assistito: {
    type: Object,
    default: null
  },
  assistiti: {
    type: Array,
    default: () => []
  },
  existingBooking: {
    type: Object,
    default: null
  },
  loading: {
    type: Boolean,
    default: false
  },
  error: {
    type: String,
    default: ''
  }
})

defineEmits(['update:modelValue', 'confirm'])
</script>

<style scoped>
.confirm-card {
  width: 100%;
  max-width: 480px;
  border-radius: 18px;
}

.summary-list {
  display: grid;
  gap: 8px;
  margin: 0;
}

.summary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 12px;
  background: var(--banco-primary-soft);
  border-radius: 10px;
}

.summary-row dt {
  color: var(--banco-muted);
  font-size: 0.82rem;
}

.summary-row dd {
  margin: 0;
  font-weight: 700;
  text-align: right;
  overflow-wrap: anywhere;
}

@media (max-width: 599px) {
  .confirm-card {
    border-radius: 18px;
  }

  .summary-row {
    flex-direction: column;
    gap: 2px;
  }

  .summary-row dd {
    text-align: left;
  }
}
</style>
