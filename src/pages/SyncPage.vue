<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader
        title="Sync produzione"
        subtitle="Scarica i dati reali da produzione e caricali in development."
      />

      <q-banner v-if="store.error" class="banco-error-banner q-mb-md" rounded role="alert">
        {{ store.error }}
      </q-banner>

      <q-banner
        v-if="!store.statusLoading && !store.enabled"
        class="banco-warning-banner q-mb-md"
        rounded
      >
        Sync disabilitato in questo ambiente. Deve essere attivo solo in development.
      </q-banner>

      <q-banner
        v-else-if="!store.statusLoading && !store.configured"
        class="banco-warning-banner q-mb-md"
        rounded
      >
        Configurare <code>PROD_SYNC_URL</code> e <code>PROD_SYNC_TOKEN</code> nel server di
        development, poi riavviare Directus.
      </q-banner>

      <q-card class="banco-card q-pa-md q-mb-md">
        <div class="text-body2 text-muted">
          La lettura da produzione è in sola lettura. Il caricamento in development
          sovrascrive assistiti, volontari, assegnazioni, calendario, eventi, prenotazioni e
          consegne. Utenti, ruoli, password e impostazioni restano quelli di development.
        </div>

        <div class="row q-gutter-md q-mt-lg">
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="cloud_download"
            label="Scarica da produzione"
            :loading="store.downloading"
            :disable="!store.configured || store.importing"
            @click="handleDownload"
          />
          <q-btn
            v-if="store.snapshot"
            unelevated
            no-caps
            color="negative"
            icon="cloud_upload"
            label="Carica in dev"
            :loading="store.importing"
            :disable="store.downloading"
            @click="confirmImport"
          />
          <q-btn
            v-if="store.snapshot || store.result"
            flat
            no-caps
            color="primary"
            icon="refresh"
            label="Nuovo sync"
            @click="store.reset()"
          />
        </div>
      </q-card>

      <q-card v-if="store.snapshot" class="banco-card q-pa-md q-mb-md">
        <div class="row items-center q-gutter-sm">
          <q-icon name="download_done" color="positive" size="md" />
          <div>
            <div class="text-subtitle1 text-weight-bold text-ink">Snapshot scaricato</div>
            <div class="text-caption text-muted">
              Da {{ store.snapshot.source || 'produzione' }} · {{ snapshotDate }}
            </div>
          </div>
        </div>

        <div class="row q-gutter-sm q-mt-md">
          <q-chip
            v-for="entry in summaryEntries"
            :key="entry.key"
            outline
            color="primary"
            class="q-ma-none"
          >
            {{ entry.label }}: <strong>{{ entry.value }}</strong>
          </q-chip>
        </div>

        <div v-if="store.result" class="text-body2 text-positive q-mt-md">
          Dati caricati in development. Backup precedente: {{ store.result.backup }}
        </div>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { Dialog, Notify } from 'quasar'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import { useSyncStore } from 'src/stores/sync'

const store = useSyncStore()

const COUNT_LABELS = {
  assistiti: 'Assistiti',
  volontari: 'Volontari',
  assegnazioni: 'Assegnazioni',
  calendario_aperture: 'Aperture',
  eccezioni_calendario: 'Eccezioni',
  eventi_calendario: 'Eventi',
  iscrizioni_eventi: 'Iscrizioni',
  prenotazioni: 'Prenotazioni',
  consegne: 'Consegne'
}

const summaryEntries = computed(() =>
  Object.entries(COUNT_LABELS)
    .filter(([key]) => store.snapshot?.counts?.[key] !== undefined)
    .map(([key, label]) => ({ key, label, value: store.snapshot.counts[key] }))
)

const snapshotDate = computed(() => {
  const raw = store.snapshot?.createdAt
  if (!raw) return ''
  return new Date(raw).toLocaleString('it-IT')
})

async function handleDownload() {
  const ok = await store.download()
  if (ok) Notify.create({ type: 'positive', message: 'Dati scaricati da produzione.' })
}

function confirmImport() {
  const counts = summaryEntries.value
    .map((entry) => `${entry.label}: ${entry.value}`)
    .join(', ')
  Dialog.create({
    title: 'Caricare i dati in development?',
    message: `L’operazione sovrascrive i dati attuali di development (${counts}). Prima viene creato un backup automatico. Continuare?`,
    cancel: true,
    persistent: true,
    ok: {
      label: 'Carica e sovrascrivi',
      color: 'negative',
      unelevated: true
    }
  }).onOk(async () => {
    const ok = await store.importSnapshot()
    if (!ok) return
    Notify.create({ type: 'positive', message: 'Dati di produzione caricati in development.' })
  })
}

onMounted(() => {
  store.loadStatus()
})
</script>
