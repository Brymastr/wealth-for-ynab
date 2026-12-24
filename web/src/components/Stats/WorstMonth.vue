<template>
  <Card class="@container flex flex-col">
    <Icon class="mb-3 rounded-lg bg-blue-400/10 p-2 text-3xl text-blue-300 sm:mb-4 sm:text-4xl" />
    <div class="stat-title font-medium text-slate-400" data-testid="stat-title">Worst Month</div>
    <Currency
      data-testid="stat-value"
      class="mt-auto pb-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl lg:text-5xl"
      :number="value"
    />
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Currency from '@/components/General/Currency.vue';
import type { WorthDate } from '@/types';
import Card from '@/components/General/Card.vue';
import Icon from '~icons/radix-icons/pin-bottom';

const props = defineProps<{
  netWorth: WorthDate[];
}>();

const diffs = computed(() => {
  const amounts = props.netWorth.map(({ worth }) => worth);
  if (amounts.length === 0) return [0];
  return amounts.map((amount, index) => {
    if (index === 0) return 0;
    else return amount - amounts[index - 1];
  });
});

const value = computed(() => Math.min(...diffs.value));
</script>
