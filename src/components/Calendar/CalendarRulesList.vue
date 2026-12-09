<template>
  <q-card class="banco-card q-pa-md q-mb-md">
    <div class="row items-center justify-between q-mb-sm">
      <h2 class="text-subtitle1 text-primary text-weight-bold q-my-none">Aperture ricorrenti</h2>
      <q-btn
        flat
        dense
        round
        icon="refresh"
        aria-label="Aggiorna calendario"
        :loading="loading"
        @click="$emit('refresh')"
      />
    </div>

    <div v-if="loading" class="column q-gutter-sm">
      <q-skeleton v-for="index in 3" :key="index" type="rect" height="92px" />
    </div>
    <EmptyState
      v-else-if="!apertures.length"
      title="Nessuna apertura configurata"
      description="Crea una regola per indicare giorni e orari di apertura."
      icon="event_available"
    />
    <div v-else class="column q-gutter-sm">
      <div v-for="apertura in apertures" :key="apertura.id" class="apertura-row">
        <div class="row items-start justify-between q-gutter-sm no-wrap">
          <div style="min-width: 0">
            <div class="text-subtitle2 text-weight-medium text-ink">{{ apertura.nome }}</div>
            <div class="text-caption text-muted q-mt-xs">
              {{ formatWeekdays(apertura.days) }} · {{ intervalLabel(apertura.interval) }}
            </div>
            <div class="text-body2 text-ink q-mt-xs">
              {{ formatTime(apertura.oraInizio) || '—' }}–{{ formatTime(apertura.oraFine) || '—' }}
              <span v-if="apertura.slot"> · slot {{ apertura.slot }} min</span>
              <span v-if="apertura.maxPerSlot"> · max {{ apertura.maxPerSlot }} per slot</span>
            </div>
            <div class="text-caption text-muted q-mt-xs">{{ validityLabel(apertura) }}</div>
          </div>
          <div class="column items-end q-gutter-xs">
            <q-badge
              rounded
              :class="aperturaStatus(apertura).classes"
              :label="aperturaStatus(apertura).label"
            />
            <q-btn
              v-if="!isAperturaClosed(apertura)"
              flat
              dense
              no-caps
              color="primary"
              icon="event_busy"
              label="Interrompi dal…"
              @click="$emit('close', apertura)"
            />
          </div>
        </div>
      </div>
    </div>
  </q-card>
</template>

<script setup>
import EmptyState from 'src/components/Staff/EmptyState.vue'
import { formatDate, formatTime, formatWeekdays, todayISO } from 'src/utils/format'

defineProps({
  apertures: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false }
})

defineEmits(['refresh', 'close'])

function isAperturaClosed(apertura) {
  return Boolean(apertura?.validTo && apertura.validTo < todayISO())
}

function aperturaStatus(apertura) {
  if (!apertura?.attivo) return { label: 'Sospesa', classes: 'bg-surface-alt text-muted' }
  if (isAperturaClosed(apertura)) return { label: 'Conclusa', classes: 'bg-surface-alt text-muted' }
  return { label: 'Attiva', classes: 'bg-positive-soft text-positive-strong' }
}

function intervalLabel(interval) {
  const value = Number(interval) || 1
  return value === 1 ? 'ogni settimana' : `ogni ${value} settimane`
}

function validityLabel(apertura) {
  if (apertura.validFrom && apertura.validTo) {
    return `Dal ${formatDate(apertura.validFrom)} al ${formatDate(apertura.validTo)}`
  }
  if (apertura.validFrom) return `Dal ${formatDate(apertura.validFrom)}`
  if (apertura.validTo) return `Fino al ${formatDate(apertura.validTo)}`
  return 'Nessun limite di validità'
}
</script>

<style scoped>
.apertura-row {
  border: 1px solid var(--banco-border);
  border-radius: 14px;
  padding: 12px 14px;
  background: var(--banco-surface);
}
</style>
