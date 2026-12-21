<template>
  <q-dialog
    :model-value="modelValue"
    :maximized="isMobile"
    :persistent="loading"
    aria-labelledby="confirm-booking-title"
    @update:model-value="updateValue"
    @keydown="trapTabKey"
  >
    <q-card class="entity-dialog-card public-dialog-card">
      <div class="public-dialog-header">
        <div class="row items-center no-wrap q-gutter-x-sm">
          <q-icon
            name="event_available"
            size="28px"
            class="text-primary-strong"
            aria-hidden="true"
          />
          <h2 id="confirm-booking-title" class="public-dialog-title col">
            Conferma la prenotazione
          </h2>
        </div>
        <p class="public-body text-muted q-mt-sm q-mb-none">
          Controlla i dati prima di confermare.
        </p>
      </div>

      <div class="dialog-scroll public-dialog-body">
        <dl class="public-summary-list">
          <div class="public-summary-row">
            <dt>Giorno</dt>
            <dd>{{ dayLabel }}</dd>
          </div>
          <div class="public-summary-row">
            <dt>Ora</dt>
            <dd>{{ slotRangeLabel(bookingSlot) }}</dd>
          </div>
          <div class="public-summary-row">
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
          class="banco-warning-banner q-mt-md"
          rounded
          role="status"
        >
          <template #avatar>
            <q-icon name="swap_horiz" aria-hidden="true" />
          </template>
          <div class="text-body2">
            Hai già una prenotazione attiva. Confermando, quella precedente verrà
            cancellata e la nuova sarà attiva.
          </div>
        </q-banner>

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
          label="Indietro"
          :disable="loading"
          @click="close"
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
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { useQuasar } from 'quasar'
import { assistitoLabel, slotRangeLabel } from './publicBookingUtils'
import { trapTabKey } from 'src/utils/focusTrap'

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

const emit = defineEmits(['update:modelValue', 'confirm'])

const $q = useQuasar()
const isMobile = computed(() => $q.screen.lt.sm)

function updateValue(value) {
  emit('update:modelValue', value)
}

function close() {
  emit('update:modelValue', false)
}
</script>
