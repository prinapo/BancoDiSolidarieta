<template>
  <component
    :is="to ? RouterLink : 'div'"
    :to="to"
    class="stat-card-link"
    :class="{ 'stat-card-link--static': !to }"
  >
    <q-card class="banco-card stat-card full-height">
      <q-card-section class="row items-center q-col-gutter-sm no-wrap">
        <div
          class="stat-card__icon flex flex-center"
          :class="`bg-${color}-1 text-${color}`"
          aria-hidden="true"
        >
          <q-icon :name="icon" size="26px" />
        </div>
        <div class="col stat-card__body">
          <div class="text-caption text-grey-7">{{ label }}</div>
          <div v-if="loading" class="q-mt-xs">
            <q-skeleton type="text" width="56px" />
          </div>
          <div v-else class="text-h5 text-weight-bold text-grey-10 stat-card__value">
            {{ value == null ? '—' : value }}<span v-if="unit && value != null" class="text-h6">{{ unit }}</span>
          </div>
          <div v-if="caption" class="text-caption text-grey-6 q-mt-xs">{{ caption }}</div>
        </div>
        <q-icon v-if="to" name="chevron_right" class="text-grey-5" aria-hidden="true" />
      </q-card-section>
    </q-card>
  </component>
</template>

<script setup>
import { RouterLink } from 'vue-router'

defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: null },
  caption: { type: String, default: '' },
  icon: { type: String, default: 'insights' },
  color: { type: String, default: 'teal' },
  to: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  unit: { type: String, default: '' }
})
</script>

<style scoped>
.stat-card-link {
  display: block;
  color: inherit;
  text-decoration: none;
  height: 100%;
}

.stat-card-link:not(.stat-card-link--static):focus-visible {
  outline: 3px solid var(--banco-primary);
  outline-offset: 3px;
  border-radius: 18px;
}

.stat-card {
  transition: transform 120ms ease, box-shadow 120ms ease;
}

.stat-card-link:not(.stat-card-link--static):hover .stat-card {
  transform: translateY(-2px);
  box-shadow: 0 14px 32px rgba(15, 118, 110, 0.14);
}

.stat-card__icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  flex: 0 0 48px;
}

.stat-card__body {
  min-width: 0;
}

.stat-card__value {
  line-height: 1.15;
}
</style>
