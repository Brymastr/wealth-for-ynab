<template>
  <Card class="@container flex flex-col">
    <Icon class="mb-3 rounded-lg bg-blue-400/10 p-2 text-3xl text-blue-300 sm:mb-4 sm:text-4xl" />
    <div class="stat-title font-medium text-slate-400" data-testid="stat-title">Positive Months</div>
    <p
      data-testid="stat-value"
      class="mt-auto text-3xl sm:text-4xl lg:text-5xl pb-1 font-semibold tracking-tight tabular-nums text-emerald-300"
    >
      {{ value }}
    </p>
  </Card>
</template>

<script setup lang="ts">
import type { WorthDate } from '@/types';
import { computed } from 'vue';
import Card from '@/components/General/Card.vue';
import Icon from '~icons/system-uicons/upward';

const props = defineProps<{
  netWorth: WorthDate[];
}>();

const diffs = computed(() => {
  if (props.netWorth.length === 0) return [0];
  return props.netWorth.map(({ worth }, index, all) => {
    if (index === 0) return 0;
    return worth - all[index - 1].worth;
  });
});

const value = computed(() => diffs.value.reduce((acc, cur) => (cur >= 0 ? acc + 1 : acc)));
</script>
