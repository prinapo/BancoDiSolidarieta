<template>
  <component
    :is="to ? RouterLink : 'div'"
    :to="to"
    class="stat-card-link"
    :class="{ 'stat-card-link--static': !to }"
  >
    <q-card class="banco-card stat-card full-height">
      <q-card-section class="stat-card__section row items-center no-wrap">
        <div class="stat-card__icon flex flex-center" :class="iconClasses" aria-hidden="true">
          <q-icon :name="icon" size="26px" />
        </div>
        <div class="col stat-card__body">
          <div class="stat-card__label">{{ label }}</div>
          <div v-if="loading" class="q-mt-xs">
            <q-skeleton type="text" width="56px" />
          </div>
          <div v-else class="stat-card__value">
            {{ value == null ? '—' : value
            }}<span v-if="unit && value != null" class="stat-card__unit">{{ unit }}</span>
          </div>
          <div v-if="caption" class="stat-card__caption">{{ caption }}</div>
        </div>
        <q-icon v-if="to" name="chevron_right" class="text-muted" aria-hidden="true" />
      </q-card-section>
    </q-card>
  </component>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

const TONE_CLASSES = {
  primary: 'bg-primary-soft text-primary-strong',
  'deep-orange': 'bg-primary-soft text-primary-strong',
  accent: 'bg-accent-soft text-ink',
  teal: 'bg-accent-soft text-ink',
  indigo: 'bg-accent-soft text-ink',
  blue: 'bg-info-soft text-info-strong',
  info: 'bg-info-soft text-info-strong',
  positive: 'bg-positive-soft text-positive-strong',
  negative: 'bg-negative-soft text-negative-strong',
  warning: 'bg-warning-soft text-warning-strong',
  grey: 'bg-surface-alt text-muted'
}

const props = defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: null },
  caption: { type: String, default: '' },
  icon: { type: String, default: 'insights' },
  color: { type: String, default: 'primary' },
  to: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  unit: { type: String, default: '' }
})

const iconClasses = computed(() => TONE_CLASSES[props.color] || TONE_CLASSES.primary)
</script>

<style scoped>
.stat-card-link {
  display: block;
  height: 100%;
  border-radius: 16px;
  color: inherit;
  text-decoration: none;
}

.stat-card-link--static {
  cursor: default;
}

.stat-card-link:not(.stat-card-link--static):hover .stat-card {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--banco-primary) 40%, var(--banco-border));
  box-shadow: var(--banco-shadow-lg);
}

.stat-card-link:not(.stat-card-link--static):active .stat-card {
  transform: translateY(0);
  box-shadow: var(--banco-shadow);
}

.stat-card-link:not(.stat-card-link--static):focus-visible {
  outline: 3px solid var(--banco-primary);
  outline-offset: 2px;
}

.stat-card-link:not(.stat-card-link--static):focus-visible .stat-card {
  box-shadow: var(--banco-shadow), var(--banco-focus-ring);
}

.stat-card {
  height: 100%;
  transition:
    transform 0.12s ease,
    box-shadow 0.12s ease,
    border-color 0.12s ease;
}

.stat-card__section {
  gap: 12px;
  padding: 16px;
}

.stat-card__icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  flex: 0 0 48px;
}

.stat-card__body {
  min-width: 0;
}

.stat-card__label,
.stat-card__caption {
  color: var(--banco-muted);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.4;
}

.stat-card__value {
  color: var(--banco-ink);
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
}

.stat-card__unit {
  margin-left: 2px;
  font-size: 1rem;
  font-weight: 700;
}

.stat-card__caption {
  margin-top: 4px;
}

@media (min-width: 600px) {
  .stat-card__section {
    padding: 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stat-card {
    transition: none;
  }

  .stat-card-link:not(.stat-card-link--static):hover .stat-card,
  .stat-card-link:not(.stat-card-link--static):active .stat-card {
    transform: none;
  }
}
</style>
