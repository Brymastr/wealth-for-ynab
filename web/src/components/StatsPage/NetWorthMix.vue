<template>
  <div class="grid grid-cols-1 gap-5 lg:grid-cols-3">
    <div class="grid grid-cols-2 gap-3 lg:col-span-3 lg:grid-cols-5" data-testid="breakdown-totals">
      <Card v-for="group of BREAKDOWN_GROUPS" :key="group" class="flex flex-col gap-1">
        <p class="text-sm font-medium text-slate-400">{{ groupLabel[group] }}</p>
        <p class="text-2xl font-semibold tracking-tight text-white tabular-nums">
          {{ shortMoney(latest[group]) }}
        </p>
        <p class="text-sm text-slate-500 tabular-nums">{{ changeText(group) }}</p>
      </Card>
    </div>

    <Card class="lg:col-span-2">
      <p class="px-1 text-lg font-semibold text-white">What your net worth is made of</p>
      <p class="px-1 pb-3 text-sm text-slate-400">
        Net worth is {{ money(latest.total) }}, {{ signedMoney(totalChange) }} over the last 12 months.
        {{ driver }}
      </p>
      <div class="h-[50vh] min-h-72">
        <LineGraph chart-id="net-worth-mix-graph" :data="graphData" :options="graphOptions" />
      </div>
    </Card>

    <AccountGroups />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import Card from '@/components/General/Card.vue';
import LineGraph from '@/components/Graphs/LineGraph.vue';
import AccountGroups from './AccountGroups.vue';
import useStats from '@/composables/stats';
import { BREAKDOWN_GROUPS, groupLabel, netWorthBreakdown, type BreakdownGroup } from '@/services/stats';
import { formatCurrency, formatCurrencyCents } from '@/services/helper';
import { axisMoney, money, monthLabel, shortMoney, signedMoney } from './format';

const { data, groups } = useStats();

const COLORS: Record<BreakdownGroup, string> = {
  cash: '#60a5fa',
  investments: '#a78bfa',
  registered: '#34d399',
  property: '#fbbf24',
  debt: '#fb7185',
};

const rows = computed(() => netWorthBreakdown(data.value?.months ?? [], groups.value));
const latest = computed(
  () =>
    rows.value[rows.value.length - 1] ?? {
      cash: 0,
      investments: 0,
      registered: 0,
      property: 0,
      debt: 0,
      total: 0,
    },
);
const yearAgo = computed(() => rows.value[Math.max(0, rows.value.length - 13)] ?? latest.value);
const totalChange = computed(() => latest.value.total - yearAgo.value.total);

function changeText(group: BreakdownGroup) {
  const change = latest.value[group] - yearAgo.value[group];
  return `${change >= 0 ? '+' : ''}${formatCurrency(change)} in 12 months`;
}

/** The group that moved net worth the most over the last 12 months. */
const driver = computed(() => {
  const changes = BREAKDOWN_GROUPS.map(group => ({
    group,
    change: latest.value[group] - yearAgo.value[group],
  }));
  const biggest = changes.sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0];
  if (!biggest || biggest.change === 0) return '';
  if (biggest.group === 'debt') {
    return biggest.change > 0
      ? `Paying down debt did the most, ${money(biggest.change)}.`
      : `New debt pulled it down the most, ${money(-biggest.change)}.`;
  }
  return `${groupLabel[biggest.group]} moved it the most, ${signedMoney(biggest.change)}.`;
});

const graphData = computed<ChartData>(() => ({
  labels: rows.value.map(({ month }) => monthLabel(month)),
  datasets: [
    ...BREAKDOWN_GROUPS.map(group => ({
      label: groupLabel[group],
      data: rows.value.map(row => row[group]),
      borderColor: COLORS[group],
      backgroundColor: `${COLORS[group]}66`,
      borderWidth: 1,
      pointRadius: 0,
      // the first asset and debt fill from zero; the other assets fill down to the one below them
      fill: group === 'debt' || group === 'cash' ? 'origin' : 'stack',
      stack: 'groups',
    })),
    // last, so the Filler plugin doesn't treat it as one of the stacked areas below the others
    {
      label: 'Net worth',
      data: rows.value.map(({ total }) => total),
      borderColor: '#f8fafc',
      backgroundColor: '#f8fafc',
      borderWidth: 2,
      pointRadius: 0,
      fill: false,
      stack: 'total',
    },
  ],
}));

const graphOptions = computed<ChartOptions>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  // tabs swap charts in and out; drawing straight away keeps a late animation from leaving one blank
  animation: false,
  interaction: { mode: 'index', intersect: false },
  scales: {
    x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } },
    y: { stacked: true, ticks: { callback: value => axisMoney(Number(value)) } },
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
