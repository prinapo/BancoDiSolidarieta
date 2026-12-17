<template>
  <q-dialog
    :model-value="modelValue"
    :persistent="saving"
    @update:model-value="(value) => emit('update:modelValue', value)"
  >
    <q-card class="edit-card">
      <q-card-section class="row items-start no-wrap q-pb-sm">
        <div class="col">
          <div class="text-h6 text-primary">
            {{ isCreate ? 'Nuova famiglia' : 'Modifica assistito' }}
          </div>
          <div class="text-caption text-muted q-mt-xs">
            <span v-if="!isCreate && assistito?.codice">Codice {{ assistito.codice }} · </span>
            {{ isCreate ? 'Inserisci i dati della nuova famiglia.' : 'Aggiorna anagrafica, contatti e dati ufficiali.' }}
          </div>
        </div>
        <q-btn
          flat
          round
          dense
          icon="close"
          aria-label="Chiudi modifica assistito"
          :disable="saving"
          @click="close"
        />
      </q-card-section>

      <q-separator />

      <q-card-section class="edit-body">
        <q-form @submit.prevent="submit">
          <div class="section-title">Anagrafica</div>
          <q-input
            v-model="form.codice"
            label="Codice"
            outlined
            dense
            required
            maxlength="50"
            :disable="saving || !isCreate"
            :error="Boolean(localError) && isCreate && !form.codice.trim()"
            hint="Codice interno univoco della famiglia"
            class="q-mb-md"
          />
          <q-input
            v-model="form.nome_referente"
            label="Nome referente o famiglia"
            outlined
            dense
            required
            autofocus
            :disable="saving"
            :error="Boolean(localError) && !form.nome_referente.trim()"
          />

          <div class="row q-col-gutter-md q-mt-xs">
            <div class="col-12 col-sm-6">
              <q-select
                v-model="form.tipo"
                :options="tipoOptions"
                label="Tipo"
                outlined
                dense
                emit-value
                map-options
                :disable="saving"
              />
            </div>
            <div class="col-12 col-sm-6">
              <q-select
                v-model="form.stato"
                :options="statoOptions"
                label="Stato"
                outlined
                dense
                emit-value
                map-options
                :disable="saving"
              />
            </div>
          </div>

          <div class="section-title q-mt-lg">Contatti</div>
          <q-input
            v-model="form.indirizzo"
            label="Indirizzo"
            outlined
            dense
            maxlength="255"
            :disable="saving"
          />
          <q-input
            v-model="form.telefono"
            label="Telefono"
            type="tel"
            outlined
            dense
            maxlength="50"
            autocomplete="tel"
            class="q-mt-md"
            :disable="saving"
          />

          <div class="section-title q-mt-lg">Dati ufficiali</div>
          <div class="row q-col-gutter-md">
            <div class="col-12 col-sm-6">
              <q-input
                v-model="form.codice_fiscale"
                label="Codice fiscale"
                outlined
                dense
                maxlength="16"
                :disable="saving"
              />
            </div>
            <div class="col-12 col-sm-6">
              <DateField
                v-model="form.data_nascita"
                label="Data di nascita"
                :disable="saving"
              />
            </div>
            <div class="col-12 col-sm-6">
              <q-input
                v-model="form.luogo_nascita"
                label="Luogo di nascita"
                outlined
                dense
                maxlength="100"
                :disable="saving"
              />
            </div>
            <div class="col-12 col-sm-6">
              <q-input
                v-model="form.sesso"
                label="Sesso"
                outlined
                dense
                maxlength="20"
                :disable="saving"
              />
            </div>
          </div>

          <div class="section-title q-mt-lg">Note</div>
          <q-input
            v-model="form.note"
            label="Note"
            type="textarea"
            autogrow
            outlined
            dense
            :disable="saving"
          />

          <q-banner v-if="localError || error" class="banco-error-banner q-mt-md" rounded role="alert">
            {{ localError || error }}
          </q-banner>

          <div class="row justify-end q-gutter-sm q-mt-lg">
            <q-btn flat no-caps label="Annulla" :disable="saving" @click="close" />
            <q-btn
              type="submit"
              unelevated
              no-caps
              color="primary"
              icon="save"
              :label="isCreate ? 'Crea famiglia' : 'Salva modifiche'"
              :loading="saving"
            />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import DateField from 'src/components/Common/DateField.vue'
import {
  assistitoToForm,
  buildAssistitoPayload,
  validateAssistitoPayload
} from 'src/utils/assistiti'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  assistito: { type: Object, default: null },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'save'])

const isCreate = computed(() => !props.assistito?.id)

const tipoOptions = [
  { label: 'Famiglia', value: 'famiglia' },
  { label: 'Singolo', value: 'singolo' }
]

const statoOptions = [
  { label: 'Attivo', value: 'attivo' },
  { label: 'Sospeso', value: 'sospeso' },
  { label: 'Terminato', value: 'terminato' }
]

const localError = ref('')
const form = ref(assistitoToForm())

function reset() {
  form.value = assistitoToForm(props.assistito)
  localError.value = ''
}

watch(
  () => [props.modelValue, props.assistito],
  ([open]) => {
    if (open) reset()
  }
)

function close() {
  if (props.saving) return
  emit('update:modelValue', false)
}

function submit() {
  localError.value = ''
  const payload = buildAssistitoPayload(form.value)
  const message = validateAssistitoPayload(payload, { requireCode: isCreate.value })
  if (message) {
    localError.value = message
    return
  }
  emit('save', form.value)
}
</script>

<style scoped>
.edit-card {
  width: min(680px, 94vw);
  max-height: 90vh;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
}

.edit-body {
  overflow-y: auto;
}

.section-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--banco-primary);
  margin-bottom: 10px;
}
</style>
