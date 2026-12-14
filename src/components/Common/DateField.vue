<template>
  <div class="date-field" @click="open">
    <q-field
      :label="label"
      :hint="hint"
      outlined
      dense
      :disable="disable"
      :aria-label="label"
    >
      <template #control>
        <div
          class="q-field__native row items-center date-field__value"
          tabindex="0"
          role="button"
          :aria-label="label"
          @click.stop="open"
          @keydown.enter.prevent="open"
          @keydown.space.prevent="open"
        >
          {{ displayValue }}
        </div>
      </template>
      <template v-if="modelValue && !disable" #append>
        <q-btn
          flat
          round
          dense
          icon="close"
          :aria-label="`Cancella ${label}`"
          @click.stop="clear"
        />
      </template>
    </q-field>

    <q-dialog v-model="menuOpen">
      <q-card>
        <q-date
          :model-value="modelValue || ''"
          :locale="dateLocale"
          mask="YYYY-MM-DD"
          today-btn
          @update:model-value="select"
        />
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { formatDate, formatDateCalendarTitle } from 'src/utils/format'

const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, default: 'Data' },
  hint: { type: String, default: '' },
  disable: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue'])
const menuOpen = ref(false)
const dateLocale = {
  headerTitle: (date) => formatDateCalendarTitle(date)
}

const displayValue = computed(() => (props.modelValue ? formatDate(props.modelValue) : ''))

function open() {
  if (!props.disable) menuOpen.value = true
}

function select(value) {
  emit('update:modelValue', value || '')
  menuOpen.value = false
}

function clear() {
  emit('update:modelValue', '')
}
</script>

<style scoped>
.date-field {
  cursor: pointer;
}

.date-field__value {
  min-height: 24px;
  cursor: pointer;
}
</style>
