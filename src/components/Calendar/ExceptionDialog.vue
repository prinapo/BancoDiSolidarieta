<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card style="width: min(520px, 94vw); max-height: 90vh; border-radius: 18px">
      <q-card-section>
        <div class="text-h6 text-primary">
          {{ isEditing ? 'Modifica eccezione' : 'Nuova eccezione' }}
        </div>
        <div class="text-caption text-muted">{{ formatDateLong(form.date) }}</div>
      </q-card-section>

      <q-card-section class="dialog-body q-pt-none">
        <q-banner v-if="bookingsCount" class="banco-warning-banner q-mb-md" rounded>
          <div class="text-body2 text-weight-bold">Prenotazioni attive</div>
          <div class="text-caption">
            Non puoi cancellare o spostare la consegna finché ci sono prenotazioni.
          </div>
          <template #action>
            <q-btn
              flat
              dense
              no-caps
              color="warning"
              label="Vai alle prenotazioni"
              :to="`/distribuzione?date=${date}`"
            />
          </template>
        </q-banner>

        <div class="row q-col-gutter-md">
          <div class="col-12">
            <q-select
              v-model="form.aperturaId"
              :options="apertureOptions"
              outlined
              dense
              emit-value
              map-options
              label="Regola di apertura"
              :disable="!apertureOptions.length"
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="form.date"
              type="date"
              outlined
              dense
              label="Data occorrenza"
              :disable="Boolean(bookingsCount)"
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="form.tipo"
              :options="tipoOptions"
              outlined
              dense
              emit-value
              map-options
              label="Tipo"
              :disable="Boolean(bookingsCount)"
            />
          </div>

          <div v-if="form.tipo === 'spostata'" class="col-12 col-sm-6">
            <q-input
              v-model="form.newDate"
              type="date"
              outlined
              dense
              label="Nuova data"
              :disable="Boolean(bookingsCount)"
            />
          </div>

          <template v-if="form.tipo !== 'cancellata'">
            <div class="col-12 col-sm-3">
              <q-input
                v-model="form.newStart"
                type="time"
                outlined
                dense
                label="Nuovo inizio"
                :disable="Boolean(bookingsCount)"
              />
            </div>
            <div class="col-12 col-sm-3">
              <q-input
                v-model="form.newEnd"
                type="time"
                outlined
                dense
                label="Nuova fine"
                :disable="Boolean(bookingsCount)"
              />
            </div>
          </template>

          <div class="col-12">
            <q-input
              v-model="form.note"
              type="textarea"
              autogrow
              outlined
              dense
              maxlength="300"
              label="Note (opzionale)"
              :disable="Boolean(bookingsCount)"
            />
          </div>
        </div>

        <q-banner v-if="store.eccezioneError" class="banco-error-banner q-mt-md" rounded>
          {{ store.eccezioneError }}
        </q-banner>
      </q-card-section>

      <q-card-actions class="q-pa-md">
        <q-btn
          v-if="isEditing"
          flat
          no-caps
          color="negative"
          label="Elimina"
          :disable="Boolean(bookingsCount)"
          :loading="store.savingEccezione"
          @click="confirmDelete"
        />
        <q-space />
        <q-btn flat no-caps label="Annulla" v-close-popup />
        <q-btn
          unelevated
          no-caps
          color="primary"
          label="Salva"
          :disable="Boolean(bookingsCount)"
          :loading="store.savingEccezione"
          @click="save"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { Dialog, Notify } from 'quasar'
import { useStaffStore } from 'src/stores/staff'
import { formatDateLong } from 'src/utils/format'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  date: { type: String, required: true },
  exception: { type: Object, default: null },
  bookingsCount: { type: Number, default: 0 }
})

const emit = defineEmits(['update:modelValue', 'saved'])

const store = useStaffStore()
const form = ref(defaultForm())

const isEditing = computed(() => Boolean(props.exception?.id))

const apertureOptions = computed(() =>
  store.calendar.aperture.map((apertura) => ({
    label: apertura.nome,
    value: apertura.id
  }))
)

const tipoOptions = [
  { label: 'Cancellata', value: 'cancellata' },
  { label: 'Spostata', value: 'spostata' },
  { label: 'Straordinaria', value: 'straordinaria' }
]

watch(
  () => [props.modelValue, props.exception?.id],
  ([open]) => {
    if (!open) return
    store.clearEccezioneError()
    form.value = props.exception
      ? {
          aperturaId: props.exception.calendarioId || store.calendar.aperture[0]?.id || '',
          date: props.exception.occurrenceDate || props.date,
          tipo: props.exception.tipo || 'cancellata',
          newDate: props.exception.newDate || props.exception.occurrenceDate || props.date,
          newStart: props.exception.newStart || '',
          newEnd: props.exception.newEnd || '',
          note: props.exception.note || ''
        }
      : defaultForm()
  },
  { immediate: true }
)

function defaultForm() {
  return {
    aperturaId: store.calendar.aperture[0]?.id || '',
    date: props.date,
    tipo: 'cancellata',
    newDate: props.date,
    newStart: '',
    newEnd: '',
    note: ''
  }
}

async function save() {
  const success = isEditing.value
    ? await store.updateEccezione(props.exception.id, { ...form.value })
    : await store.createEccezione({ ...form.value })
  if (!success) return
  emit('saved')
  emit('update:modelValue', false)
  Notify.create({
    type: 'positive',
    message: isEditing.value ? 'Eccezione aggiornata.' : 'Eccezione aggiunta.'
  })
}

function confirmDelete() {
  if (!props.exception?.id) return
  Dialog.create({
    title: 'Eliminare l’eccezione?',
    message: 'La data tornerà al comportamento della regola.',
    cancel: true,
    persistent: true,
    ok: { label: 'Elimina', color: 'negative', unelevated: true }
  }).onOk(async () => {
    const success = await store.deleteEccezione(props.exception.id)
    if (!success) return
    emit('saved')
    emit('update:modelValue', false)
    Notify.create({ type: 'positive', message: 'Eccezione eliminata.' })
  })
}
</script>

<style scoped>
.dialog-body {
  overflow: auto;
}
</style>
