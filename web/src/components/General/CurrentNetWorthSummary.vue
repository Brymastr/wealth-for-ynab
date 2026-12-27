<template>
  <Card class="flex flex-col">
    <div class="text-sm font-medium text-slate-400">
      {{ projected ? 'Projected month' : 'Selected month' }}
    </div>
    <div class="text-2xl font-semibold tracking-tight text-white sm:text-3xl" data-testid="summary-month">
      {{ date }}
    </div>

    <dl
      class="mt-4 flex flex-1 flex-col justify-between divide-y divide-white/10 border-t border-white/10 sm:mt-6"
    >
      <!-- Current value -->
      <div class="flex items-center justify-between gap-4 py-3 sm:py-4">
        <dt class="text-slate-400">Net worth</dt>
        <dd>
          <Currency
            class="justify-end text-2xl font-semibold tabular-nums sm:text-3xl"
            :number="worth"
            :arrow="false"
            :full="true"
            :instant="following"
            data-testid="summary-worth"
          />
        </dd>
      </div>

      <!-- Change in value -->
      <div class="flex items-center justify-between gap-4 py-3 sm:py-4">
        <dt class="text-slate-400">Change</dt>
        <dd>
          <Currency
            class="justify-end text-2xl font-semibold tabular-nums sm:text-3xl"
            v-if="difference"
            :number="difference"
            :arrow="true"
            :full="true"
            :instant="following"
          />
          <Currency
            class="justify-end text-2xl font-semibold tabular-nums sm:text-3xl"
            v-else
            :number="0"
            :arrow="false"
            :full="false"
          />
        </dd>
      </div>

      <!-- a projected month: its likely range (Horizon) -->
      <div v-if="projected" class="flex items-center justify-between gap-4 py-3 sm:py-4">
        <dt class="text-slate-400">Likely between</dt>
        <dd
          class="text-right text-lg font-semibold tabular-nums text-blue-300 sm:text-xl"
          data-testid="summary-range"
        >
          {{ formatCurrency(projected.low, true) }} and {{ formatCurrency(projected.high, true) }}
        </dd>
      </div>

      <!-- Deviation from average change -->
      <div v-else class="flex items-center justify-between gap-4 py-3 sm:py-4">
        <dt class="text-slate-400">Vs average change</dt>
        <dd>
          <Currency
            class="justify-end text-2xl font-semibold tabular-nums sm:text-3xl"
            v-if="difference"
            :number="deviationFromAverageChange"
            :arrow="true"
            :full="true"
            :instant="following"
          />
          <Currency
            class="justify-end text-2xl font-semibold tabular-nums sm:text-3xl"
            v-else
            :number="0"
            :arrow="false"
            :full="false"
          />
        </dd>
      </div>
    </dl>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { formatCurrency, formatDate } from '@/services/helper';
import Currency from '@/components/General/Currency.vue';
import type { WorthDate } from '@/types';
import Card from '@/components/General/Card.vue';

const props = defineProps<{
  selectedItem: WorthDate;
  forecast?: boolean;
  netWorth: WorthDate[];
  /** The pointer is on the chart: figures jump to each month instead of counting (Horizon). */
  following?: boolean;
}>();

const projected = computed(() => props.selectedItem.projected);

const difference = computed(() => {
  if (props.selectedItem.previous !== undefined) {
    return props.selectedItem.worth - props.selectedItem.previous.worth;
  } else return null;
});

const date = computed(() => formatDate(props.selectedItem.date));

const worth = computed(() => props.selectedItem.worth);

const averageChange = computed(() => {
  const first = props.netWorth[0]?.worth ?? 0;
  const last = props.netWorth[props.netWorth.length - 1]?.worth ?? 0;

  const numMonths = props.netWorth.length;
  return (last - first) / numMonths;
});

const deviationFromAverageChange = computed(() => (difference.value ?? 0) - averageChange.value);
</script>
