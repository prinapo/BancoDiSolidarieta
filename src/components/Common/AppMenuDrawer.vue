<template>
  <q-drawer
    :model-value="modelValue"
    show-if-above
    bordered
    :width="260"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template v-for="(group, index) in groups" :key="group.key">
      <q-separator v-if="index > 0" spaced />
      <div
        v-if="group.label"
        class="menu-group-label q-px-md q-pt-sm q-pb-xs text-caption text-muted"
      >
        {{ group.label }}
      </div>
      <q-list padding>
        <q-item v-for="item in group.items" :key="item.to" clickable :to="item.to" exact>
          <q-item-section avatar>
            <q-icon :name="item.icon" />
          </q-item-section>
          <q-item-section>{{ item.label }}</q-item-section>
        </q-item>
      </q-list>
    </template>
  </q-drawer>
</template>

<script setup>
defineProps({
  modelValue: { type: Boolean, default: false },
  groups: { type: Array, default: () => [] }
})

defineEmits(['update:modelValue'])
</script>

<style scoped>
.menu-group-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
</style>
