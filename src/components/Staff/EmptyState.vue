<template>
  <div class="empty-state text-center q-pa-lg">
    <q-icon :name="icon" size="44px" class="text-grey-5" aria-hidden="true" />
    <div class="text-subtitle1 text-weight-medium text-grey-8 q-mt-sm">{{ title }}</div>
    <div v-if="description" class="text-body2 text-grey-7 q-mt-xs">{{ description }}</div>
    <slot />
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, default: 'Nessun dato disponibile' },
  description: { type: String, default: '' },
  icon: { type: String, default: 'inbox' }
})
</script>

<style scoped>
.empty-state {
  border: 1px dashed #d1d5db;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.6);
}
</style>
