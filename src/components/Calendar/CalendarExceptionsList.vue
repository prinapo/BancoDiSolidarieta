<template>
  <q-card class="banco-card q-pa-md">
    <div class="row items-center justify-between q-mb-sm">
      <h2 class="text-subtitle1 text-primary text-weight-bold q-my-none">Eccezioni</h2>
      <q-badge rounded class="bg-surface-alt text-ink">{{ exceptions.length }}</q-badge>
    </div>

    <div v-if="loading" class="column q-gutter-sm">
      <q-skeleton v-for="index in 2" :key="index" type="rect" height="76px" />
    </div>
    <EmptyState
      v-else-if="!sorted.length"
      title="Nessuna eccezione"
      description="Cancellazioni, spostamenti e aperture straordinarie compariranno qui."
      icon="event_busy"
    />
    <div v-else class="column q-gutter-sm">
      <div v-for="eccezione in sorted" :key="eccezione.id" class="eccezione-row">
        <div class="row items-center q-gutter-sm">
          <q-badge rounded :class="exceptionTypeInfo(eccezione.tipo).classes">
            <q-icon
              :name="exceptionTypeInfo(eccezione.tipo).icon"
              size="12px"
              class="q-mr-xs"
            />
            {{ exceptionTypeInfo(eccezione.tipo).label }}
          </q-badge>
          <span class="text-body2 text-weight-medium text-ink">
            {{ formatDate(eccezione.occurrenceDate) }}
          </span>
        </div>
        <div v-if="eccezione.calendarioNome" class="text-caption text-muted q-mt-xs">
          {{ eccezione.calendarioNome }}
        </div>
        <div v-if="eccezione.newStart || eccezione.newEnd" class="text-body2 text-ink q-mt-xs">
          Nuovo orario: {{ formatTime(eccezione.newStart) || '—' }}–{{
            formatTime(eccezione.newEnd) || '—'
          }}
        </div>
        <div v-if="eccezione.note" class="text-caption text-muted q-mt-xs">
          {{ eccezione.note }}
        </div>
      </div>
    </div>
  </q-card>
</template>

<script setup>
import { computed } from 'vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import { formatDate, formatTime } from 'src/utils/format'
import { exceptionTypeInfo } from 'src/utils/events'

const props = defineProps({
  exceptions: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false }
})

const sorted = computed(() =>
  [...props.exceptions].sort((first, second) =>
    String(second.occurrenceDate || '').localeCompare(String(first.occurrenceDate || ''))
  )
)
</script>

<style scoped>
.eccezione-row {
  border: 1px solid var(--banco-border);
  border-radius: 14px;
  padding: 12px 14px;
  background: var(--banco-surface);
}
</style>
