<template>
  <q-dialog
    :model-value="modelValue"
    :maximized="isMobile"
    @update:model-value="(value) => emit('update:modelValue', value)"
  >
    <q-card class="detail-card entity-dialog-card">
      <q-card-section class="row items-start no-wrap q-pb-sm">
        <div class="col">
          <div class="text-h6 text-primary q-mb-xs">
            {{ assistito?.referente || 'Dettaglio assistito' }}
          </div>
          <div class="row items-center q-gutter-sm">
            <span v-if="assistito?.codice" class="text-body2 text-muted">
              Codice {{ assistito.codice }}
            </span>
            <StatusBadge v-if="assistito?.stato" :status="assistito.stato" kind="assistito" />
          </div>
        </div>
        <q-btn flat round dense icon="close" aria-label="Chiudi dettaglio" @click="close" />
      </q-card-section>

      <q-separator />

      <q-card-section class="detail-body dialog-scroll">
        <div class="detail-grid q-mb-md">
          <div v-for="field in visibleFields" :key="field.label" class="detail-field">
            <div class="text-caption text-muted">{{ field.label }}</div>
            <a
              v-if="field.href"
              :href="field.href"
              class="text-body2 text-primary text-weight-medium"
            >
              {{ field.value }}
            </a>
            <div v-else class="text-body2 text-ink text-pre-wrap">{{ field.value }}</div>
          </div>
        </div>

        <slot name="relations" />

        <q-banner v-if="error" class="banco-error-banner q-mb-md" rounded>
          <div class="row items-center justify-between no-wrap q-gutter-sm">
            <span>{{ error }}</span>
            <q-btn
              flat
              dense
              no-caps
              color="negative"
              label="Riprova"
              icon="refresh"
              @click="emit('retry')"
            />
          </div>
        </q-banner>

        <div v-if="loading" class="q-py-lg">
          <div class="row items-center q-gutter-sm text-muted">
            <q-spinner size="20px" color="primary" />
            <span class="text-body2">Caricamento dello storico…</span>
          </div>
          <q-skeleton type="rect" height="54px" class="q-mt-md" />
          <q-skeleton type="rect" height="54px" class="q-mt-sm" />
        </div>

        <template v-else>
          <section class="q-mb-md" aria-labelledby="storico-prenotazioni">
            <h2 id="storico-prenotazioni" class="text-subtitle2 text-ink q-mt-none q-mb-sm">
              Prenotazioni recenti
            </h2>
            <div v-if="!prenotazioni.length" class="text-body2 text-muted">
              Nessuna prenotazione recuperata.
            </div>
            <q-list v-else separator class="history-list">
              <q-item v-for="prenotazione in prenotazioni" :key="prenotazione.id">
                <q-item-section>
                  <q-item-label>
                    {{ formatDate(prenotazione.date) }}
                    <span v-if="prenotazione.time">
                      · {{ prenotazione.time }}<span v-if="prenotazione.fine">–{{ prenotazione.fine }}</span>
                    </span>
                  </q-item-label>
                  <q-item-label v-if="prenotazione.canale" caption>
                    Canale: {{ prenotazione.canale }}
                  </q-item-label>
                  <q-item-label v-if="prenotazione.note" caption>
                    Note: {{ prenotazione.note }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <StatusBadge :status="prenotazione.stato" />
                </q-item-section>
              </q-item>
            </q-list>
          </section>

          <section aria-labelledby="storico-consegne">
            <h2 id="storico-consegne" class="text-subtitle2 text-ink q-mt-none q-mb-sm">
              Consegne recenti
            </h2>
            <div v-if="!consegne.length" class="text-body2 text-muted">
              Nessuna consegna recuperata.
            </div>
            <q-list v-else separator class="history-list">
              <q-item v-for="consegna in consegne" :key="consegna.id">
                <q-item-section>
                  <q-item-label>
                    {{ formatDate(consegna.date) }}
                    <span v-if="consegna.time">· {{ consegna.time }}</span>
                  </q-item-label>
                  <q-item-label v-if="consegna.motivo" caption>
                    Motivo: {{ consegna.motivo }}
                  </q-item-label>
                  <q-item-label v-if="consegna.ritiratoDa" caption>
                    Ritirato da: {{ consegna.ritiratoDa }}
                    <span v-if="consegna.delegato"> (delegato)</span>
                  </q-item-label>
                  <q-item-label v-if="consegna.operatore" caption>
                    Operatore: {{ consegna.operatore }}
                  </q-item-label>
                  <q-item-label v-if="consegna.note" caption>
                    Note: {{ consegna.note }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <StatusBadge :status="consegna.esito" />
                </q-item-section>
              </q-item>
            </q-list>
          </section>
        </template>
      </q-card-section>

      <q-separator />
      <q-card-actions class="dialog-footer">
        <slot name="actions" />
        <q-space />
        <q-btn
          v-if="canEdit"
          outline
          no-caps
          color="primary"
          icon="edit"
          label="Modifica"
          @click="emit('edit')"
        />
        <q-btn flat no-caps color="primary" label="Chiudi" @click="close" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { useQuasar } from 'quasar'
import StatusBadge from 'src/components/Staff/StatusBadge.vue'
import { formatDate, telHref } from 'src/utils/format'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  assistito: { type: Object, default: null },
  prenotazioni: { type: Array, default: () => [] },
  consegne: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  canEdit: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'retry', 'edit'])

const $q = useQuasar()
const isMobile = computed(() => $q.screen.lt.sm)

const visibleFields = computed(() => {
  const item = props.assistito
  if (!item) return []
  return [
    { label: 'Tipo', value: item.tipo },
    { label: 'Indirizzo', value: item.indirizzo },
    { label: 'Zona', value: item.zona },
    {
      label: 'Telefono',
      value: item.telefono,
      href: item.telefono ? telHref(item.telefono) : ''
    },
    { label: 'Inizio assistenza', value: item.dataInizio ? formatDate(item.dataInizio) : '' },
    {
      label: 'Ultimo ritiro',
      value: item.ultimoRitiro ? formatDate(item.ultimoRitiro) : ''
    },
    { label: 'Note', value: item.note, wide: true }
  ].filter((field) => field.value)
})

function close() {
  emit('update:modelValue', false)
}
</script>

<style scoped>
.detail-card {
  width: min(720px, 96vw);
  max-width: 720px;
}

.detail-body {
  padding-bottom: 28px;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 14px;
}

.detail-field {
  min-width: 0;
}

.detail-field:has(.text-pre-wrap) {
  grid-column: 1 / -1;
}

.history-list {
  border-radius: 12px;
  overflow: hidden;
  background: var(--banco-surface);
}

@media (max-width: 599px) {
  .detail-card {
    width: 100vw;
    max-width: 100vw;
  }

  .detail-body {
    padding-bottom: 32px;
  }
}
</style>
