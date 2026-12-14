<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card style="width: min(520px, 94vw); max-height: 90vh; border-radius: 18px">
      <q-card-section>
        <div class="text-h6 text-primary">
          {{ isEditing ? 'Modifica evento' : 'Nuovo evento' }}
        </div>
        <div class="text-caption text-muted">{{ formatDateLong(form.data) }}</div>
      </q-card-section>

      <q-card-section class="dialog-body q-pt-none">
        <q-banner v-if="hasSignups" class="bg-primary-soft text-primary q-mb-md" rounded>
          <div class="text-body2 text-weight-bold">Evento con iscritti</div>
          <div class="text-caption">
            Data e ora sono bloccate. Puoi modificare titolo, tipo, luogo e descrizione.
          </div>
        </q-banner>

        <div class="row q-col-gutter-md">
          <div class="col-12">
            <q-input v-model="form.titolo" outlined dense label="Titolo" />
          </div>
          <div class="col-12 col-sm-4">
            <q-select
              v-model="form.tipo"
              :options="EVENT_TYPE_OPTIONS"
              outlined
              dense
              emit-value
              map-options
              label="Tipo"
              @update:model-value="onTypeChange"
            />
          </div>
          <div class="col-6 col-sm-4">
            <q-input
              v-model="form.data"
              type="date"
              outlined
              dense
              label="Data"
              :disable="hasSignups"
            />
          </div>
          <div class="col-6 col-sm-4">
            <q-input
              v-model="form.oraInizio"
              type="time"
              outlined
              dense
              label="Ora inizio"
              :disable="hasSignups"
            />
          </div>
          <div class="col-6 col-sm-4">
            <q-input
              v-model="form.oraFine"
              type="time"
              outlined
              dense
              label="Ora fine"
              :disable="hasSignups"
            />
          </div>
          <div v-if="form.tipo === 'altro'" class="col-6 col-sm-4">
            <q-input v-model="form.colore" type="color" outlined dense label="Colore" />
          </div>
          <div class="col-12 col-sm-8">
            <q-input v-model="form.luogo" outlined dense label="Luogo (opzionale)" />
          </div>
          <div class="col-12">
            <q-input
              v-model="form.descrizione"
              type="textarea"
              autogrow
              outlined
              dense
              maxlength="500"
              label="Descrizione (opzionale)"
            />
          </div>
        </div>

        <div v-if="event?.partecipanti?.length" class="q-mt-md">
          <div class="text-caption text-muted q-mb-xs">Iscritti</div>
          <div class="q-gutter-xs">
            <div
              v-for="person in event.partecipanti"
              :key="person.id"
              class="row items-center justify-between no-wrap"
            >
              <span class="text-body2 text-ink">{{ person.nome || person.email }}</span>
              <q-btn
                flat
                dense
                round
                color="negative"
                icon="delete"
                aria-label="Rimuovi iscrizione"
                @click="confirmRemoveSignup(person)"
              />
            </div>
          </div>
          <q-btn
            flat
            dense
            no-caps
            color="primary"
            icon="mail"
            label="Invia messaggio agli iscritti"
            class="q-mt-sm"
            @click="messageOpen = true"
          />
        </div>

        <q-banner v-if="store.eventError" class="banco-error-banner q-mt-md" rounded>
          {{ store.eventError }}
        </q-banner>
      </q-card-section>

      <q-card-actions class="q-pa-md">
        <q-btn
          v-if="isEditing && !hasSignups"
          flat
          no-caps
          color="negative"
          label="Elimina"
          :loading="store.savingEvent"
          @click="confirmDelete"
        />
        <q-space />
        <q-btn flat no-caps label="Annulla" v-close-popup />
        <q-btn
          unelevated
          no-caps
          color="primary"
          :label="isEditing ? 'Salva' : 'Crea evento'"
          :loading="store.savingEvent"
          @click="save"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>

  <MessageDialog
    v-model="messageOpen"
    title="Messaggio agli iscritti"
    hint="Email registrata nella cronologia notifiche."
    :loading="sendingMessage"
    :error="store.eventError"
    @send="sendMessage"
  />
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { Dialog, Notify } from 'quasar'
import { useStaffStore } from 'src/stores/staff'
import { formatDateLong } from 'src/utils/format'
import { EVENT_TYPE_OPTIONS } from 'src/utils/events'
import MessageDialog from 'src/components/Staff/MessageDialog.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  date: { type: String, required: true },
  event: { type: Object, default: null }
})

const emit = defineEmits(['update:modelValue', 'saved'])

const store = useStaffStore()
const form = ref(defaultForm())
const messageOpen = ref(false)
const sendingMessage = ref(false)

const isEditing = computed(() => Boolean(props.event?.id))
const hasSignups = computed(() => Boolean(props.event?.iscritti))

watch(
  () => [props.modelValue, props.event?.id],
  ([open]) => {
    if (!open) return
    store.clearEventError()
    form.value = props.event
      ? {
          titolo: props.event.titolo,
          tipo: props.event.tipo || 'altro',
          data: props.event.data,
          oraInizio: props.event.ora_inizio,
          oraFine: props.event.ora_fine || '',
          colore: props.event.colore || '',
          luogo: props.event.luogo || '',
          descrizione: props.event.descrizione || ''
        }
      : defaultForm()
    if (form.value.tipo === 'altro' && !form.value.colore) {
      form.value.colore = themeColor('--banco-primary')
    }
  },
  { immediate: true }
)

function defaultForm() {
  return {
    titolo: '',
    tipo: 'scarico_camion',
    data: props.date,
    oraInizio: '08:00',
    oraFine: '10:00',
    colore: '',
    luogo: '',
    descrizione: ''
  }
}

function onTypeChange(tipo) {
  form.value.colore = tipo === 'altro' ? themeColor('--banco-primary') : ''
}

async function save() {
  const success = isEditing.value
    ? await store.updateEvent(props.event.id, { ...form.value })
    : await store.createEvent({ ...form.value })
  if (!success) return
  emit('saved')
  emit('update:modelValue', false)
  Notify.create({
    type: 'positive',
    message: isEditing.value ? 'Evento aggiornato.' : 'Evento creato.'
  })
}

function confirmDelete() {
  if (!props.event?.id) return
  Dialog.create({
    title: 'Eliminare l’evento?',
    message: 'L’evento verrà rimosso dal calendario.',
    cancel: true,
    persistent: true,
    ok: { label: 'Elimina', color: 'negative', unelevated: true }
  }).onOk(async () => {
    const success = await store.deleteEvent(props.event.id)
    if (!success) return
    emit('saved')
    emit('update:modelValue', false)
    Notify.create({ type: 'positive', message: 'Evento eliminato.' })
  })
}

function confirmRemoveSignup(person) {
  if (!props.event?.id || !person?.id) return
  Dialog.create({
    title: 'Rimuovere l’iscrizione?',
    message: `Rimuovere ${person.nome || person.email} dall’evento?`,
    cancel: true,
    persistent: true,
    ok: { label: 'Rimuovi', color: 'negative', unelevated: true }
  }).onOk(async () => {
    const success = await store.removeEventSignup(props.event.id, person.id)
    if (success) Notify.create({ type: 'positive', message: 'Iscrizione rimossa.' })
  })
}

async function sendMessage(text) {
  if (!props.event?.id) return
  sendingMessage.value = true
  const success = await store.sendEventMessage(props.event.id, text)
  sendingMessage.value = false
  if (!success) return
  messageOpen.value = false
  Notify.create({ type: 'positive', message: 'Messaggio registrato (email simulata).' })
}

function themeColor(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}
</script>

<style scoped>
.dialog-body {
  overflow: auto;
}
</style>
