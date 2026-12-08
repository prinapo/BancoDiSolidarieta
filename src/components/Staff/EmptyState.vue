<template>
  <div class="empty-state text-center q-pa-lg">
    <q-icon :name="icon" size="44px" class="text-muted" aria-hidden="true" />
    <div class="text-subtitle1 text-weight-medium text-ink q-mt-sm">{{ title }}</div>
    <div v-if="description" class="text-body2 text-muted q-mt-xs">{{ description }}</div>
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
  border: 1px dashed var(--banco-border);
  border-radius: 16px;
  background: var(--banco-white-60);
}
</style>
