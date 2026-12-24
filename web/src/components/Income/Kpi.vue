<template>
  <Card class="flex flex-col justify-between">
    <div class="text-sm font-medium text-slate-400">{{ props.label }}</div>
    <div
      class="py-2 text-3xl font-semibold tracking-tight whitespace-nowrap text-white tabular-nums sm:text-4xl"
    >
      {{ props.value }}
    </div>
    <div class="min-h-5 text-sm text-slate-500">{{ props.detail }}</div>
  </Card>
</template>

<script setup lang="ts">
import Card from '@/components/General/Card.vue';

const props = defineProps<{
  label: string;
  value: string;
  detail?: string;
}>();
</script>
