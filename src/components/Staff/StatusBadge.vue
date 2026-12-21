<template>
  <q-badge rounded :class="info.classes" class="status-badge">
    <q-icon :name="info.icon" size="16px" class="status-badge__icon" aria-hidden="true" />
    <span>{{ info.label }}</span>
  </q-badge>
</template>

<script setup>
import { computed } from 'vue'
import { statusInfo } from 'src/utils/staff'

const props = defineProps({
  status: { type: String, default: '' },
  kind: { type: String, default: 'booking' }
})

const info = computed(() => statusInfo(props.kind, props.status))
</script>

<style scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
}

.status-badge__icon {
  flex: 0 0 auto;
}
</style>
