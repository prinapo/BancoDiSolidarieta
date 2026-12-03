<template>
  <div class="page-header q-mb-lg">
    <div class="page-header__text">
      <h1 class="text-h5 text-teal-9 text-weight-bold q-my-none">{{ title }}</h1>
      <p v-if="subtitle" class="text-body2 text-grey-7 q-mt-xs q-mb-none">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="page-header__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' }
})
</script>

<style scoped>
.page-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.page-header__text {
  min-width: 0;
}

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
