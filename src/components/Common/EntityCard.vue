<template>
  <q-card
    class="banco-card entity-card"
    :class="{
      'banco-card--interactive entity-card--clickable': clickable,
      'entity-card--dense': dense
    }"
    :tabindex="clickable ? 0 : undefined"
    :role="clickable ? 'button' : undefined"
    :aria-label="clickable ? ariaLabel || title : undefined"
    @click="onActivate"
    @keydown.enter="onKeyActivate"
    @keydown.space.prevent="onKeyActivate"
  >
    <q-card-section class="entity-card__section">
      <div v-if="icon" class="entity-card__avatar flex flex-center" aria-hidden="true">
        <q-icon :name="icon" size="22px" />
      </div>

      <div class="entity-card__body">
        <div class="entity-card__heading">
          <slot name="title">
            <span class="entity-card__title">{{ title }}</span>
          </slot>
          <slot name="badge" />
        </div>
        <div v-if="subtitle || $slots.subtitle" class="entity-card__subtitle">
          <slot name="subtitle">{{ subtitle }}</slot>
        </div>
        <div v-if="$slots.default" class="entity-card__content">
          <slot />
        </div>
        <slot name="footer" />
      </div>

      <div
        v-if="$slots.actions || clickable"
        class="entity-card__side"
        :class="{ 'entity-card__side--top': sideAlign === 'start' }"
      >
        <slot name="actions" />
        <q-icon
          v-if="clickable && !$slots.actions"
          name="chevron_right"
          class="text-muted entity-card__chevron"
          aria-hidden="true"
        />
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup>
const props = defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  icon: { type: String, default: '' },
  clickable: { type: Boolean, default: false },
  dense: { type: Boolean, default: false },
  sideAlign: { type: String, default: 'center' },
  ariaLabel: { type: String, default: '' }
})

const emit = defineEmits(['activate'])

function isInteractiveTarget(target) {
  return Boolean(target?.closest?.('button, a, input, textarea, select, .q-btn, .q-checkbox, .q-toggle'))
}

function onActivate(event) {
  if (!props.clickable || isInteractiveTarget(event?.target)) return
  emit('activate')
}

function onKeyActivate(event) {
  if (!props.clickable) return
  if (isInteractiveTarget(event?.target) && event.target !== event.currentTarget) return
  emit('activate')
}
</script>

<style scoped>
.entity-card {
  width: 100%;
}

.entity-card__section {
  display: flex;
  flex-wrap: nowrap;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
}

.entity-card--dense .entity-card__section {
  gap: 10px;
  padding: 12px 14px;
}

.entity-card__avatar {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--banco-primary-soft);
  color: var(--banco-primary-strong);
}

.entity-card--dense .entity-card__avatar {
  width: 38px;
  height: 38px;
}

.entity-card__body {
  flex: 1 1 auto;
  min-width: 0;
}

.entity-card__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
}

.entity-card__title {
  min-width: 0;
  color: var(--banco-ink);
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.entity-card--dense .entity-card__title {
  font-size: 1rem;
}

.entity-card__subtitle {
  margin-top: 4px;
  color: var(--banco-muted);
  font-size: 0.875rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.entity-card__content {
  margin-top: 8px;
  color: var(--banco-ink);
  font-size: 0.875rem;
  line-height: 1.5;
}

.entity-card__side {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  align-self: center;
  gap: 8px;
}

.entity-card__side :deep(.q-btn) {
  min-width: 44px;
  min-height: 44px;
}

.entity-card__side--top {
  align-self: flex-start;
}

.entity-card__chevron {
  font-size: 24px;
}

.entity-card__content :deep(.entity-row) {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  flex-wrap: wrap;
  line-height: 1.4;
}

.entity-card__content :deep(.entity-row + .entity-row) {
  margin-top: 4px;
}

.entity-card__content :deep(.entity-row__icon) {
  flex: 0 0 auto;
  margin-top: 2px;
}

@media (min-width: 600px) {
  .entity-card__section {
    gap: 16px;
    padding: 20px;
  }

  .entity-card--dense .entity-card__section {
    padding: 16px;
  }

  .entity-card__title {
    font-size: 1.25rem;
  }

  .entity-card--dense .entity-card__title {
    font-size: 1.0625rem;
  }
}
</style>
