<template>
  <Card class="@container flex flex-col">
    <Icon class="mb-3 rounded-lg bg-blue-400/10 p-2 text-3xl text-blue-300 sm:mb-4 sm:text-4xl" />
    <div class="stat-title font-medium text-slate-400" data-testid="stat-title">Average Change</div>
    <Currency
      data-testid="stat-value"
      class="mt-auto pb-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl lg:text-5xl"
      :number="value"
    />
  </Card>
</template>

<script setup lang="ts">
import Currency from '@/components/General/Currency.vue';
import type { WorthDate } from '@/types';
import { computed } from 'vue';
import Card from '@/components/General/Card.vue';
import Icon from '~icons/material-symbols/difference-outline-rounded';

const props = defineProps<{
  netWorth: WorthDate[];
}>();

const value = computed(() => {
  const first = props.netWorth[0]?.worth ?? 0;
  const last = props.netWorth[props.netWorth.length - 1]?.worth ?? 0;

  const numMonths = props.netWorth.length;
  return (last - first) / numMonths;
});
</script>
