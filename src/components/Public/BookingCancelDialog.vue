<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    aria-labelledby="cancel-booking-title"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card class="cancel-card">
      <q-card-section>
        <div class="row items-center no-wrap">
          <q-icon
            name="event_busy"
            color="negative"
            size="28px"
            class="q-mr-sm"
            aria-hidden="true"
          />
          <h2 id="cancel-booking-title" class="text-h6 text-ink q-my-none">
            Annullare la prenotazione?
          </h2>
        </div>
        <p class="text-body2 text-muted q-mt-sm q-mb-none">
          La prenotazione attiva verrà rimossa. Potrai prenotare di nuovo se ci sono
          ancora posti liberi.
        </p>
      </q-card-section>

      <q-card-section class="q-pt-none">
        <dl class="summary-list">
          <div class="summary-row">
            <dt>Giorno</dt>
            <dd>{{ formatDateLabel(booking?.date) || '—' }}</dd>
          </div>
          <div class="summary-row">
            <dt>Ora</dt>
            <dd>{{ booking?.time || '—' }}</dd>
          </div>
          <div class="summary-row">
            <dt>{{ famiglie.length > 1 ? 'Famiglie' : 'Famiglia' }}</dt>
            <dd>
              <template v-if="famiglie.length">
                <div
                  v-for="(famiglia, index) in famiglie"
                  :key="famiglia.id || famiglia.codice || index"
                >
                  {{ assistitoLabel(famiglia) || 'Famiglia da associare al ritiro' }}
                </div>
              </template>
              <template v-else>Famiglia da associare al ritiro</template>
            </dd>
          </div>
        </dl>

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
          label="Mantieni prenotazione"
          :disable="loading"
          @click="$emit('update:modelValue', false)"
        />
        <q-btn
          unelevated
          no-caps
          color="negative"
          label="Annulla prenotazione"
          :loading="loading"
          :disable="loading"
          @click="$emit('confirm')"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { assistitoLabel, bookingFamiglie, formatDateLabel } from './publicBookingUtils'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  booking: {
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

const famiglie = computed(() => bookingFamiglie(props.booking))
</script>

<style scoped>
.cancel-card {
  width: 100%;
  max-width: 460px;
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
  background: var(--banco-negative-soft);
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
  .cancel-card {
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
