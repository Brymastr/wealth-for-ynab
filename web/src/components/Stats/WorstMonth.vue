<template>
  <Card class="@container flex flex-col">
    <Icon class="text-4xl sm:text-5xl mb-2 sm:mb-4" />
    <div class="stat-title" data-testid="stat-title">Worst Month</div>
    <Currency
      data-testid="stat-value"
      class="mt-auto text-3xl sm:text-4xl lg:text-5xl pb-3 sm:pb-5"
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
