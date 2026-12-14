<template>
  <div class="date-field" @click="open">
    <q-input
      :model-value="displayValue"
      :label="label"
      :hint="hint"
      outlined
      dense
      stack-label
      readonly
      :disable="disable"
      :aria-label="label"
      class="date-field__input"
      @keydown.enter.prevent="open"
      @keydown.space.prevent="open"
    >
      <template #prepend>
        <q-icon name="event" aria-hidden="true" />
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
    </q-input>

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

.date-field__input,
.date-field__input :deep(input) {
  cursor: pointer;
}
</style>
