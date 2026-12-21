<template>
  <q-card
    class="banco-card assistiti-card q-px-md q-py-sm q-mb-md"
    aria-labelledby="assistiti-title"
  >
    <div class="row items-center no-wrap assistiti-header">
      <h2 id="assistiti-title" class="col text-h6 text-primary q-my-none">
        Assistiti
      </h2>
      <q-btn
        ref="instructionsTrigger"
        flat
        round
        dense
        color="primary"
        icon="info_outline"
        aria-label="Istruzioni sugli assistiti"
        class="assistiti-info-btn"
        @click="instructionsOpen = true"
      />
    </div>

    <template v-if="hasAssignedFamilies">
      <div class="family-options" role="group" aria-label="Famiglie assegnate">
        <q-option-group
          :model-value="modelValue"
          :options="options"
          type="checkbox"
          color="primary"
          dense
          @update:model-value="$emit('update:modelValue', $event)"
        />
      </div>
      <q-banner v-if="error" class="banco-error-banner q-mt-xs" rounded dense>
        {{ error }}
      </q-banner>
    </template>

    <q-input
      v-else
      class="assistiti-code q-mt-xs"
      :model-value="manualCode"
      label="Codice assistito (opzionale)"
      placeholder="es. FAM-001"
      outlined
      dense
      color="primary"
      maxlength="32"
      autocomplete="off"
      autocapitalize="characters"
      :error="Boolean(error)"
      :error-message="error"
      @update:model-value="$emit('update:manualCode', $event)"
    >
      <template #prepend>
        <q-icon name="badge" aria-hidden="true" />
      </template>
    </q-input>

    <q-dialog
      v-model="instructionsOpen"
      aria-labelledby="assistiti-instructions-title"
      @hide="restoreInstructionsFocus"
    >
      <q-card class="assistiti-instructions-card">
        <q-card-section class="row items-start no-wrap">
          <q-icon
            name="info"
            color="primary"
            size="24px"
            class="q-mr-sm q-mt-xs"
            aria-hidden="true"
          />
          <h2 id="assistiti-instructions-title" class="col text-h6 text-primary q-my-none">
            Come funziona la scelta degli assistiti
          </h2>
          <q-btn
            flat
            round
            dense
            icon="close"
            aria-label="Chiudi istruzioni assistiti"
            class="assistiti-dialog-close"
            @click="instructionsOpen = false"
          />
        </q-card-section>

        <q-separator />

        <q-card-section>
          <p class="text-body2 text-ink q-mb-none">{{ instructions }}</p>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Ho capito"
            class="assistiti-dialog-btn"
            @click="instructionsOpen = false"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-card>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useDialogFocusReturn } from 'src/composables/useDialogFocusReturn'
import { assistitiInstructions } from './publicBookingUtils'

const props = defineProps({
  hasAssignedFamilies: {
    type: Boolean,
    default: false
  },
  options: {
    type: Array,
    default: () => []
  },
  modelValue: {
    type: Array,
    default: () => []
  },
  manualCode: {
    type: String,
    default: ''
  },
  error: {
    type: String,
    default: ''
  }
})

defineEmits(['update:modelValue', 'update:manualCode'])

const instructionsOpen = ref(false)
const {
  triggerRef: instructionsTrigger,
  restoreFocus: restoreInstructionsFocus
} = useDialogFocusReturn()
const instructions = computed(() => assistitiInstructions(props.hasAssignedFamilies))
</script>

<style scoped>
.assistiti-card {
  border: 1px solid var(--banco-border);
}

.assistiti-header {
  min-height: 36px;
}

.assistiti-info-btn,
.assistiti-dialog-close,
.assistiti-dialog-btn {
  min-width: 44px;
  min-height: 44px;
}

.assistiti-code {
  margin-top: 4px;
}

.family-options {
  display: grid;
}

.family-options :deep(.q-option-group) {
  display: grid;
  gap: 0;
  margin-right: 0;
  margin-left: 0;
}

.family-options :deep(.q-checkbox) {
  width: 100%;
  min-height: 44px;
  padding: 0 4px;
  font-size: 0.94rem;
}

.family-options :deep(.q-checkbox__label) {
  padding-left: 8px;
  line-height: 1.25;
  white-space: normal;
  overflow-wrap: anywhere;
}

.assistiti-instructions-card {
  width: min(480px, 94vw);
  border-radius: 18px;
}
</style>
