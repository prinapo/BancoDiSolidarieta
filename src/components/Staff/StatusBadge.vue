<template>
  <q-badge rounded :class="info.classes" :label="info.label" class="status-badge" />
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
  font-size: 12px;
  padding: 5px 10px;
}
</style>
