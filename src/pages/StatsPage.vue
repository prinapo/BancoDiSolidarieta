<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader title="Statistiche" subtitle="Contatori, presenze e andamento delle distribuzioni.">
        <template #actions>
          <q-btn
            outline
            no-caps
            color="primary"
            icon="refresh"
            label="Aggiorna"
            :loading="store.statsLoading"
            @click="store.loadStats()"
          />
        </template>
      </PageHeader>

      <q-banner v-if="store.statsError" class="banco-error-banner q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.statsError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="refresh"
            label="Riprova"
            @click="store.loadStats()"
          />
        </div>
      </q-banner>

      <div v-if="store.statsLoading" class="row q-col-gutter-md">
        <div v-for="index in 4" :key="index" class="col-12 col-sm-6 col-md-3">
          <q-card class="banco-card q-pa-md">
            <q-skeleton type="text" width="60%" />
            <q-skeleton type="text" width="35%" class="q-mt-sm" />
          </q-card>
        </div>
      </div>

      <EmptyState
        v-else-if="!stats?.hasData"
        title="Nessun dato statistico"
        description="I contatori compariranno quando saranno disponibili distribuzioni e assistiti."
        icon="insights"
      />

      <template v-else>
        <div class="row q-col-gutter-md q-mb-lg">
          <div v-for="tile in stats.tiles" :key="tile.key" class="col-12 col-sm-6 col-md-3">
            <StatCard
              :label="tile.label"
              :value="tile.value"
              :icon="tile.icon"
              :color="tile.color"
              :to="tile.to || ''"
              :unit="tile.unit || ''"
            />
          </div>
        </div>

        <div class="row q-col-gutter-md">
          <div v-if="stats.assistiti.items.length" class="col-12 col-md-6">
            <q-card class="banco-card q-pa-md full-height">
              <h2 class="text-subtitle1 text-primary text-weight-bold q-mt-none q-mb-md">
                Assistiti per stato
              </h2>
              <div class="q-gutter-md">
                <div v-for="item in stats.assistiti.items" :key="item.label">
                  <div class="row items-center justify-between q-mb-xs">
                    <span class="text-body2 text-ink">{{ item.label }}</span>
                    <span class="text-body2 text-weight-medium text-ink">{{ item.value }}</span>
                  </div>
                  <q-linear-progress
                    :value="item.percent / 100"
                    :color="item.color"
                    track-color="surface-alt"
                    size="12px"
                    rounded
                  />
                </div>
              </div>
            </q-card>
          </div>

          <div v-if="stats.esiti.items.length" class="col-12 col-md-6">
            <q-card class="banco-card q-pa-md full-height">
              <h2 class="text-subtitle1 text-primary text-weight-bold q-mt-none q-mb-md">
                Esiti delle distribuzioni
              </h2>
              <div class="q-gutter-md">
                <div v-for="item in stats.esiti.items" :key="item.label">
                  <div class="row items-center justify-between q-mb-xs">
                    <span class="text-body2 text-ink">{{ item.label }}</span>
                    <span class="text-body2 text-weight-medium text-ink">
                      {{ item.value }} · {{ formatPercent(item.percent) }}
                    </span>
                  </div>
                  <q-linear-progress
                    :value="item.percent / 100"
                    :color="item.color"
                    track-color="surface-alt"
                    size="12px"
                    rounded
                  />
                </div>
              </div>
            </q-card>
          </div>
        </div>

        <q-card v-if="stats.extras.length" class="banco-card q-pa-md q-mt-md">
          <h2 class="text-subtitle1 text-primary text-weight-bold q-mt-none q-mb-md">
            Altri indicatori
          </h2>
          <div class="row q-col-gutter-md">
            <div v-for="item in stats.extras" :key="item.key" class="col-6 col-sm-4 col-md-3">
              <div class="extra-metric">
                <div class="text-caption text-muted">{{ item.label }}</div>
                <div class="text-h6 text-weight-bold text-ink">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </q-card>
      </template>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import StatCard from 'src/components/Staff/StatCard.vue'
import { useStaffStore } from 'src/stores/staff'
import { formatPercent } from 'src/utils/format'

const store = useStaffStore()
const stats = computed(() => store.stats)

onMounted(() => {
  store.loadStats()
})
</script>

<style scoped>
.extra-metric {
  border-radius: 12px;
  background: var(--banco-background);
  padding: 10px 12px;
  height: 100%;
}
</style>
