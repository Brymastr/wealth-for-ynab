<template>
  <p v-if="!result" class="px-1 py-5 text-lg text-slate-400">
    Spending trends need at least six finished months in this plan, so there's a usual to compare against.
  </p>

  <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-5">
    <Card class="lg:col-span-3">
      <p class="px-1 text-lg font-semibold text-white">{{ headline }}</p>
      <p class="px-1 pb-3 text-sm text-slate-400">
        Average a month over {{ range(result.recentMonths) }}, against the
        {{ result.baselineMonths.length }} months before. Tap a category to see its history.
      </p>
      <ul class="divide-y divide-white/5" data-testid="spending-trends">
        <li v-for="trend of shown" :key="trend.id">
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-lg px-1 py-2 text-left hover:bg-white/5"
            :class="{ 'bg-white/5': trend.id === selectedId }"
            :data-testid="`trend-${trend.id}`"
            @click="selectedId = trend.id"
          >
            <div class="min-w-0 flex-1">
              <p class="truncate text-slate-200">
                {{ trend.name }}
                <span
                  v-if="trend.creeping"
                  class="ml-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-200"
                  data-testid="creeping"
                  >Creeping up</span
                >
              </p>
              <p class="truncate text-sm text-slate-500">{{ trend.groupName }}</p>
            </div>
            <div class="text-right tabular-nums">
              <p class="text-slate-200">{{ money(trend.recent) }}</p>
              <p class="text-sm text-slate-500">usually {{ money(trend.usual) }}</p>
            </div>
            <p
              class="w-14 shrink-0 text-right text-sm font-medium tabular-nums"
              :class="trend.change > 0 ? 'text-amber-200' : 'text-emerald-300'"
            >
              {{ trend.changeShare === null ? 'New' : signedPercent(trend.changeShare) }}
            </p>
          </button>
        </li>
      </ul>
      <button
        v-if="result.trends.length > LIMIT"
        type="button"
        class="mt-2 px-1 text-sm font-medium text-blue-300 hover:text-blue-200"
        @click="showAll = !showAll"
      >
        {{ showAll ? 'Show fewer' : `Show all ${result.trends.length} categories` }}
      </button>
    </Card>

    <Card class="lg:col-span-2">
      <p class="px-1 text-lg font-semibold text-white">{{ selected?.name ?? 'Category' }}</p>
      <p class="px-1 pb-3 text-sm text-slate-400">Each month, with its 12-month average</p>
      <div class="h-screen-2/5">
        <BarGraph chart-id="category-trend-graph" :data="graphData" :options="graphOptions" />
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import Card from '@/components/General/Card.vue';
import BarGraph from '@/components/Graphs/BarGraph.vue';
import useStats from '@/composables/stats';
import { categorySeries, categoryTrends } from '@/services/stats';
import { formatCurrencyCents } from '@/services/helper';
import { BLUE, GREEN } from '@/colors';
import { axisMoney, money, monthLabel, signedPercent } from './format';

const LIMIT = 10;
const { data } = useStats();

const result = computed(() => categoryTrends(data.value?.months ?? [], data.value?.categories ?? []));
const creeping = computed(() => result.value?.trends.filter(({ creeping }) => creeping) ?? []);
const showAll = ref(false);
const shown = computed(
  () => (showAll.value ? result.value?.trends : result.value?.trends.slice(0, LIMIT)) ?? [],
);

const headline = computed(() => {
  const count = creeping.value.length;
  if (count === 0) return 'No category is creeping up';
  return count === 1 ? '1 category is creeping up' : `${count} categories are creeping up`;
});

const pickedId = ref<string | null>(null);
const selectedId = computed({
  get: () => pickedId.value ?? creeping.value[0]?.id ?? result.value?.trends[0]?.id ?? null,
  set: value => (pickedId.value = value),
});
const selected = computed(() => result.value?.trends.find(({ id }) => id === selectedId.value));
const series = computed(() =>
  selectedId.value ? categorySeries(data.value?.months ?? [], selectedId.value) : [],
);

function range(months: string[]) {
  if (months.length === 0) return '';
  return `${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`;
}

const graphData = computed<ChartData>(() => ({
  labels: series.value.map(({ month }) => monthLabel(month)),
  datasets: [
    {
      type: 'line',
      label: '12-month average',
      data: series.value.map(({ average }) => average),
      borderColor: GREEN,
      backgroundColor: GREEN,
      pointRadius: 0,
      tension: 0.3,
      spanGaps: true,
    },
    { type: 'bar', label: 'Spent', data: series.value.map(({ spent }) => spent), backgroundColor: BLUE },
  ],
}));

const graphOptions = computed<ChartOptions>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  // tabs swap charts in and out; drawing straight away keeps a late animation from leaving one blank
  animation: false,
  interaction: { mode: 'index', intersect: false },
  scales: {
    x: { grid: { display: false }, ticks: { maxTicksLimit: 6 } },
    y: { beginAtZero: true, ticks: { callback: value => axisMoney(Number(value)) } },
  },
  plugins: {
    legend: { display: true, position: 'bottom' },
    tooltip: {
      enabled: true,
      callbacks: { label: item => `${item.dataset.label}: ${formatCurrencyCents(item.parsed.y ?? 0)}` },
    },
  },
}));
</script>
