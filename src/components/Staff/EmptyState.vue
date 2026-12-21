<template>
  <div class="empty-state" role="status">
    <div class="empty-state__icon" aria-hidden="true">
      <q-icon :name="icon" size="44px" />
    </div>
    <div class="empty-state__title">{{ title }}</div>
    <p v-if="description" class="empty-state__description">{{ description }}</p>
    <div v-if="$slots.default || actionLabel">
      <slot>
        <q-btn
          unelevated
          no-caps
          color="primary"
          class="empty-state__action q-mt-md banco-touch-target"
          :icon="actionIcon"
          :label="actionLabel"
          @click="$emit('action')"
        />
      </slot>
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, default: 'Nessun dato disponibile' },
  description: { type: String, default: '' },
  icon: { type: String, default: 'inbox' },
  actionLabel: { type: String, default: '' },
  actionIcon: { type: String, default: '' }
})

defineEmits(['action'])
</script>

<style scoped>
.empty-state {
  padding: 24px 16px;
  border: 1px dashed var(--banco-border);
  border-radius: 16px;
  background: var(--banco-surface);
  text-align: center;
}

.empty-state__icon {
  display: inline-flex;
  color: var(--banco-muted);
}

.empty-state__title {
  margin-top: 8px;
  color: var(--banco-ink);
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.25;
}

.empty-state__description {
  max-width: 44ch;
  margin: 4px auto 0;
  color: var(--banco-muted);
  font-size: 0.875rem;
  line-height: 1.5;
}

.empty-state__action {
  min-height: 44px;
}

@media (min-width: 600px) {
  .empty-state {
    padding: 32px 24px;
  }

  .empty-state__title {
    font-size: 1.25rem;
  }
}
</style>
