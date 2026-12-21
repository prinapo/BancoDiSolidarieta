<template>
  <div class="page-header">
    <div class="page-header__text">
      <h1 class="page-header__title">{{ title }}</h1>
      <p v-if="subtitle" class="page-header__subtitle">{{ subtitle }}</p>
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
  gap: 8px 12px;
  margin-bottom: 16px;
}

.page-header__text {
  min-width: 0;
  flex: 1 1 200px;
}

.page-header__title {
  margin: 0;
  color: var(--banco-primary-strong);
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.page-header__subtitle {
  margin: 4px 0 0;
  color: var(--banco-muted);
  font-size: 0.875rem;
  line-height: 1.4;
}

.page-header__actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.page-header__actions :deep(.q-btn) {
  min-width: 44px;
  min-height: 44px;
}

@media (min-width: 600px) {
  .page-header {
    margin-bottom: 24px;
  }

  .page-header__title {
    font-size: 1.625rem;
  }
}
</style>
