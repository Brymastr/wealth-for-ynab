<template>
  <div
    class="cursor-pointer transition duration-100 ease-out hover:bg-white/5 rounded-lg text-lg flex justify-between leading-10 px-3 sm:px-5 select-none"
    @click="action"
  >
    <p>{{ label }}</p>
    <p :class="enabled === true ? 'text-emerald-400' : 'text-slate-500'">
      {{ enabled === true ? 'Enabled' : 'Disabled' }}
    </p>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  action?: (event: MouseEvent) => void;
  enabled?: boolean;
  label?: string;
}>();
</script>
