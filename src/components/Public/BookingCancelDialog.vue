<template>
  <q-dialog
    :model-value="modelValue"
    :maximized="isMobile"
    :persistent="loading"
    aria-labelledby="cancel-booking-title"
    @update:model-value="updateValue"
    @keydown="trapTabKey"
  >
    <q-card class="entity-dialog-card public-dialog-card">
      <div class="public-dialog-header">
        <div class="row items-center no-wrap q-gutter-x-sm">
          <q-icon
            name="event_busy"
            size="28px"
            class="text-negative-strong"
            aria-hidden="true"
          />
          <h2 id="cancel-booking-title" class="public-dialog-title text-ink col">
            Annullare la prenotazione?
          </h2>
        </div>
        <p class="public-body text-muted q-mt-sm q-mb-none">
          La prenotazione attiva verrà rimossa. Potrai prenotare di nuovo se ci sono
          ancora posti liberi.
        </p>
      </div>

      <div class="dialog-scroll public-dialog-body">
        <dl class="public-summary-list">
          <div class="public-summary-row public-summary-row--danger">
            <dt>Giorno</dt>
            <dd>{{ formatDateLabel(booking?.date) || '—' }}</dd>
          </div>
          <div class="public-summary-row public-summary-row--danger">
            <dt>Ora</dt>
            <dd>{{ booking?.time || '—' }}</dd>
          </div>
          <div class="public-summary-row public-summary-row--danger">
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
          <div class="text-body2">{{ error }}</div>
        </q-banner>
      </div>

      <div class="dialog-footer public-dialog-footer">
        <q-btn
          flat
          no-caps
          class="text-muted"
          label="Mantieni prenotazione"
          :disable="loading"
          @click="close"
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
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { useQuasar } from 'quasar'
import { assistitoLabel, bookingFamiglie, formatDateLabel } from './publicBookingUtils'
import { trapTabKey } from 'src/utils/focusTrap'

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

const emit = defineEmits(['update:modelValue', 'confirm'])

const $q = useQuasar()
const isMobile = computed(() => $q.screen.lt.sm)
const famiglie = computed(() => bookingFamiglie(props.booking))

function updateValue(value) {
  emit('update:modelValue', value)
}

function close() {
  emit('update:modelValue', false)
}
</script>
