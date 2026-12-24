<template>
  <Card class="@container flex flex-col">
    <Icon class="text-4xl sm:text-5xl mb-2 sm:mb-4" />
    <div class="stat-title" data-testid="stat-title">Average Change</div>
    <Currency
      data-testid="stat-value"
      class="mt-auto text-3xl sm:text-4xl lg:text-5xl pb-3 sm:pb-5"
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
