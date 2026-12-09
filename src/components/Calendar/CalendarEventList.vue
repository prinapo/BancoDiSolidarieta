<template>
  <q-card class="banco-card q-pa-md q-mb-md">
    <div class="row items-center justify-between q-mb-sm">
      <div>
        <h2 class="text-subtitle1 text-primary text-weight-bold q-my-none">Eventi</h2>
        <p class="text-caption text-muted q-mb-none q-mt-xs">
          Scarico camion, pulizia banco e altri eventi. Le iscrizioni sono visibili qui.
        </p>
      </div>
      <q-btn
        flat
        dense
        round
        icon="refresh"
        aria-label="Aggiorna eventi"
        :loading="loading"
        @click="$emit('refresh')"
      />
    </div>

    <div v-if="loading" class="column q-gutter-sm">
      <q-skeleton v-for="index in 2" :key="index" type="rect" height="72px" />
    </div>
    <EmptyState
      v-else-if="!sorted.length"
      title="Nessun evento"
      description="Crea un evento per raccogliere le iscrizioni dei volontari."
      icon="event"
    />
    <div v-else class="column q-gutter-sm">
      <div
        v-for="event in sorted"
        :key="event.id"
        class="event-row event-row--clickable"
        :style="{ borderLeftColor: eventColor(event) }"
        @click="$emit('edit', event.data)"
      >
        <div class="row items-start justify-between q-gutter-sm no-wrap">
          <div style="min-width: 0">
            <div class="row items-center q-gutter-xs">
              <span class="event-dot" :style="{ background: eventColor(event) }" />
              <span class="text-subtitle2 text-weight-medium text-ink">{{ event.titolo }}</span>
              <q-badge
                v-if="eventTypeLabel(event.tipo) !== event.titolo"
                class="bg-surface-alt text-muted"
              >
                {{ eventTypeLabel(event.tipo) }}
              </q-badge>
              <q-icon name="edit" size="16px" class="text-muted q-ml-auto" aria-hidden="true" />
            </div>
            <div class="text-caption text-muted q-mt-xs">
              {{ formatDate(event.data) }} · {{ event.ora_inizio
              }}<span v-if="event.ora_fine">–{{ event.ora_fine }}</span>
              <span v-if="event.luogo"> · {{ event.luogo }}</span>
            </div>
            <div v-if="event.descrizione" class="text-body2 text-ink q-mt-xs">
              {{ event.descrizione }}
            </div>
            <div class="q-mt-sm">
              <span class="text-caption text-muted">
                {{ event.iscritti }} {{ event.iscritti === 1 ? 'iscritto' : 'iscritti' }}
              </span>
              <div v-if="event.partecipanti?.length" class="row q-gutter-xs q-mt-xs">
                <q-badge
                  v-for="person in event.partecipanti"
                  :key="person.id"
                  class="bg-primary-soft text-primary-strong"
                >
                  {{ person.nome || person.email }}
                </q-badge>
              </div>
              <div v-else class="text-caption text-muted q-mt-xs">Nessuna iscrizione.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </q-card>
</template>

<script setup>
import { computed } from 'vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import { formatDate } from 'src/utils/format'
import { eventColor } from 'src/utils/theme'
import { eventTypeLabel } from 'src/utils/events'

const props = defineProps({
  events: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false }
})

defineEmits(['edit', 'refresh'])

const sorted = computed(() =>
  [...props.events].sort((first, second) =>
    `${first.data} ${first.ora_inizio}`.localeCompare(`${second.data} ${second.ora_inizio}`)
  )
)
</script>

<style scoped>
.event-row {
  border: 1px solid var(--banco-border);
  border-left: 5px solid var(--banco-primary);
  border-radius: 14px;
  padding: 12px 14px;
  background: var(--banco-surface);
}

.event-row--clickable {
  cursor: pointer;
}

.event-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}
</style>
