<template>
  <figure
    class="relative overflow-hidden rounded-2xl bg-slate-900/70 ring-1 ring-white/10 shadow-2xl shadow-black/40 backdrop-blur"
  >
    <!-- headline numbers -->
    <figcaption class="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 px-5 pt-5 sm:px-6 sm:pt-6">
      <div>
        <div class="text-sm font-medium text-slate-400">Net worth</div>
        <div class="text-3xl font-semibold tracking-tight text-white tabular-nums sm:text-4xl">
          {{ formatCurrency(stats.current, true) }}
        </div>
      </div>
      <div
        class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold tabular-nums"
        :class="stats.change >= 0 ? 'bg-emerald-400/10 text-emerald-300' : 'bg-rose-400/10 text-rose-300'"
      >
        <UpIcon v-if="stats.change >= 0" aria-hidden="true" />
        <DownIcon v-else aria-hidden="true" />
        {{ formatCurrency(Math.abs(stats.change)) }}
        <span class="font-normal text-slate-400">over {{ stats.months }} months</span>
      </div>
    </figcaption>

    <!-- the chart: click it for a new set of made-up numbers -->
    <div class="h-64 cursor-pointer px-2 sm:h-80" role="img" :aria-label="chartLabel">
      <Chart type="line" chartId="header-line-graph" :data="data" :options="options" />
    </div>

    <!-- stats from the same series -->
    <dl class="grid grid-cols-2 border-t border-white/10 sm:grid-cols-4">
      <div v-for="stat in statList" :key="stat.label" class="px-5 py-4 sm:px-6">
        <dt class="text-xs font-medium tracking-wide text-slate-400 uppercase">{{ stat.label }}</dt>
        <dd class="mt-1 text-lg font-semibold text-slate-100 tabular-nums">{{ stat.value }}</dd>
      </div>
    </dl>

    <div
      class="flex items-center justify-between gap-4 border-t border-white/10 px-5 py-3 text-xs text-slate-500 sm:px-6"
    >
      <span>Sample data, not a real plan</span>
      <button
        type="button"
        class="inline-flex items-center gap-1.5 font-medium text-slate-400 transition hover:text-white"
        @click="emit('shuffle')"
      >
        <ShuffleIcon aria-hidden="true" />
        New numbers
      </button>
    </div>
  </figure>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import { formatCurrency } from '@/services/helper';
import type { SampleStats } from '@/composables/dummyGraph';
import UpIcon from '~icons/ri/arrow-right-up-line';
import DownIcon from '~icons/ri/arrow-right-down-line';
import ShuffleIcon from '~icons/ri/shuffle-line';

const props = defineProps<{
  data: ChartData;
  options: ChartOptions;
  stats: SampleStats;
}>();

const emit = defineEmits<{ shuffle: [] }>();

// Chart.js is the biggest library in the app, so the chart loads just after the rest of the page, into the
// space kept for it; the headline numbers and stats around it show at once. Chart.vue registers Filler, which
// draws the fill under the line.
const Chart = defineAsyncComponent(() => import('@/components/Graphs/Chart.vue'));

function signed(value: number) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatCurrency(Math.abs(value))}`;
}

const statList = computed(() => [
  { label: 'Best month', value: signed(props.stats.best) },
  { label: 'Worst month', value: signed(props.stats.worst) },
  { label: 'Avg change', value: signed(props.stats.averageChange) },
  { label: 'Months up', value: `${props.stats.positiveMonths} of ${props.stats.months - 1}` },
]);

const chartLabel = computed(
  () =>
    `Sample chart of net worth over ${props.stats.months} months, ending at ${formatCurrency(props.stats.current, true)}`,
);
</script>
