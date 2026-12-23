<template>
  <Card class="flex flex-col justify-between">
    <div class="text-xl">{{ props.label }}</div>
    <div class="text-4xl text-blue-600 whitespace-nowrap py-2">{{ props.value }}</div>
    <div class="text-base text-gray-600 min-h-[1.5rem]">{{ props.detail }}</div>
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
