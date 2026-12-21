<template>
  <div class="page-header q-mb-md">
    <div class="page-header__text">
      <h1 class="text-h6 text-primary text-weight-bold q-my-none">{{ title }}</h1>
      <p v-if="subtitle" class="text-caption text-muted q-mt-xs q-mb-none">{{ subtitle }}</p>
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
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.page-header__text {
  min-width: 0;
  flex: 1 1 180px;
}

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.page-header__actions :deep(.q-btn) {
  min-height: 44px;
}
</style>
