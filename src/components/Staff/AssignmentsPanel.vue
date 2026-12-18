<template>
  <section class="assignments-panel" :aria-label="title">
    <div class="row items-center justify-between q-col-gutter-sm q-mb-sm">
      <div class="col text-subtitle2 text-ink">{{ title }}</div>
      <div class="col-auto">
        <q-btn
          flat
          dense
          no-caps
          color="primary"
          :icon="mode === 'volunteer' ? 'group_add' : 'person_add'"
          :label="createLabel"
          :disable="saving"
          @click="$emit('create')"
        />
      </div>
    </div>

    <q-select
      v-model="addValue"
      :options="availableOptions"
      :label="addLabel"
      outlined
      dense
      use-input
      emit-value
      map-options
      input-debounce="0"
      :loading="loading"
      :disable="saving || loading"
      @filter="onFilter"
      @update:model-value="onAdd"
    >
      <template #prepend>
        <q-icon name="search" aria-hidden="true" />
      </template>
    </q-select>

    <q-banner v-if="error" class="banco-error-banner q-mt-sm" rounded dense role="alert">
      {{ error }}
    </q-banner>

    <div v-if="loading && !linkedRows.length" class="q-mt-sm">
      <q-skeleton type="text" width="55%" />
      <q-skeleton type="text" width="40%" class="q-mt-xs" />
    </div>
    <div v-else-if="!linkedRows.length" class="text-body2 text-muted q-mt-sm">
      {{ emptyLabel }}
    </div>
    <q-list v-else separator class="q-mt-sm">
      <q-item v-for="row in linkedRows" :key="row.assignmentId" class="q-px-none">
        <q-item-section class="col overflow-hidden">
          <q-item-label class="text-ink break-text">{{ row.label }}</q-item-label>
          <q-item-label v-if="row.meta" caption class="break-text">{{ row.meta }}</q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-btn
            flat
            round
            dense
            icon="link_off"
            color="negative"
            class="icon-action"
            :aria-label="`Scollega ${row.label}`"
            :disable="saving"
            @click="confirmUnlink(row)"
          >
            <q-tooltip>Scollega</q-tooltip>
          </q-btn>
        </q-item-section>
      </q-item>
    </q-list>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { Dialog } from 'quasar'

const props = defineProps({
  mode: { type: String, default: 'volunteer' },
  entityId: { type: String, default: '' },
  assignments: { type: Array, default: () => [] },
  options: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' }
})

const emit = defineEmits(['add', 'remove', 'create'])

const addValue = ref('')
const filterTerm = ref('')

const isVolunteerMode = computed(() => props.mode === 'volunteer')
const title = computed(() =>
  isVolunteerMode.value ? 'Famiglie assegnate' : 'Volontari collegati'
)
const addLabel = computed(() =>
  isVolunteerMode.value ? 'Aggiungi famiglia' : 'Aggiungi volontario'
)
const createLabel = computed(() =>
  isVolunteerMode.value ? 'Crea nuova famiglia' : 'Crea nuovo volontario'
)
const emptyLabel = computed(() =>
  isVolunteerMode.value
    ? 'Nessuna famiglia collegata a questo volontario.'
    : 'Nessun volontario collegato a questa famiglia.'
)

const linkedRows = computed(() => {
  const rows = []
  for (const assignment of props.assignments || []) {
    if (isVolunteerMode.value) {
      if (assignment.volontario?.id !== props.entityId || !assignment.assistito?.id) continue
      rows.push({
        assignmentId: assignment.id,
        id: assignment.assistito.id,
        label: assignment.assistito.referente || 'Famiglia',
        meta: assignment.assistito.codice ? `Codice ${assignment.assistito.codice}` : ''
      })
    } else {
      if (assignment.assistito?.id !== props.entityId || !assignment.volontario?.id) continue
      rows.push({
        assignmentId: assignment.id,
        id: assignment.volontario.id,
        label: assignment.volontario.nome || assignment.volontario.email || 'Volontario',
        meta: assignment.volontario.email || ''
      })
    }
  }
  return rows
})

const availableOptions = computed(() => {
  const linkedIds = new Set(linkedRows.value.map((row) => row.id))
  const term = filterTerm.value.trim().toLowerCase()
  return (props.options || [])
    .filter((option) => option?.id && !linkedIds.has(option.id))
    .filter((option) => {
      if (!term) return true
      return [option.label, option.meta, option.code].some((value) =>
        String(value || '').toLowerCase().includes(term)
      )
    })
    .map((option) => ({ label: option.label, value: option.id }))
})

function onFilter(value, update) {
  filterTerm.value = value || ''
  update()
}

function onAdd(value) {
  if (!value) return
  addValue.value = ''
  filterTerm.value = ''
  emit('add', value)
}

function confirmUnlink(row) {
  const targetLabel = row.label || 'questo elemento'
  Dialog.create({
    title: 'Scollegare?',
    message: `Vuoi scollegare ${targetLabel}? L’anagrafica non verrà eliminata.`,
    cancel: true,
    persistent: true,
    ok: { label: 'Scollega', color: 'negative', unelevated: true }
  }).onOk(() => emit('remove', row.assignmentId))
}
</script>
