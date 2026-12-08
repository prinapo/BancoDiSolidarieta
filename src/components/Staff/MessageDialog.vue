<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card style="width: min(460px, 94vw); border-radius: 18px">
      <q-card-section>
        <div class="text-h6 text-primary">{{ title }}</div>
        <div v-if="subtitle" class="text-caption text-muted">{{ subtitle }}</div>
        <div v-if="hint" class="text-caption text-muted">{{ hint }}</div>
      </q-card-section>
      <q-card-section class="q-pt-none">
        <q-input
          v-model="text"
          type="textarea"
          autogrow
          outlined
          dense
          :label="label"
          maxlength="500"
        />
        <q-banner v-if="error" class="banco-error-banner q-mt-sm" rounded>
          {{ error }}
        </q-banner>
      </q-card-section>
      <q-card-actions align="right" class="q-pa-md">
        <q-btn flat no-caps label="Annulla" v-close-popup />
        <q-btn
          unelevated
          no-caps
          color="primary"
          label="Invia"
          :loading="loading"
          @click="send"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: 'Invia messaggio' },
  subtitle: { type: String, default: '' },
  hint: { type: String, default: '' },
  label: { type: String, default: 'Messaggio' },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'send'])

const text = ref('')

watch(
  () => props.modelValue,
  (open) => {
    if (open) text.value = ''
  }
)

function send() {
  emit('send', text.value)
}
</script>
