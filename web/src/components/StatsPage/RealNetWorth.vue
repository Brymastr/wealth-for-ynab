<template>
  <p v-if="!result" class="px-1 py-5 text-lg text-slate-400" data-testid="real-no-cpi">
    I couldn't load Canada's CPI from the Bank of Canada just now, so net worth can't be adjusted for
    inflation. Refresh to try again.
  </p>

  <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-3">
    <Kpi
      label="Real growth, last 12 months"
      :value="signedPercent(result.realGrowth12)"
      :detail="`${signedPercent(result.nominalGrowth12)} before inflation`"
      data-testid="real-growth"
    />
    <Kpi
      label="Inflation, last 12 months"
      :value="percent(result.inflation12, 1)"
      detail="Total CPI, Canada"
    />
    <Kpi
      :label="`Net worth in ${monthLabel(first.month)}`"
      :value="first.real === null ? '–' : money(first.real)"
      :detail="first.real === null ? '' : `In today's dollars (${money(first.nominal)} back then)`"
    />

    <Card class="lg:col-span-3">
      <p class="px-1 text-lg font-semibold text-white">Net worth before and after inflation</p>
      <p class="px-1 pb-3 text-sm text-slate-400">
        In {{ monthLabel(result.baseMonth) }} dollars, the latest month with CPI.
      </p>
      <div class="h-screen-2/5">
        <LineGraph chart-id="real-net-worth-graph" :data="graphData" :options="graphOptions" />
      </div>
      <p class="px-1 pt-3 text-sm text-slate-500" data-testid="cpi-source">
        {{ cpi?.label }}{{ cpi?.seriesId && cpi.seriesId !== 'SAMPLE' ? `, series ${cpi.seriesId}` : '' }}.
        Source:
        <a
          :href="cpi?.sourceUrl"
          target="_blank"
          rel="noopener"
          class="text-blue-300 underline hover:text-blue-200"
          >{{ cpi?.source }}</a>.
      </p>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import Card from '@/components/General/Card.vue';
import Kpi from '@/components/Income/Kpi.vue';
import LineGraph from '@/components/Graphs/LineGraph.vue';
import useStats from '@/composables/stats';
import { monthlyNetWorth, realNetWorth } from '@/services/stats';
import { formatCurrencyCents } from '@/services/helper';
import { BLUE, GREEN } from '@/colors';
import { axisMoney, money, monthLabel, percent, signedPercent } from './format';

const { data, groups } = useStats();

const cpi = computed(() => data.value?.cpi ?? null);
const result = computed(() =>
  realNetWorth(monthlyNetWorth(data.value?.months ?? [], groups.value), cpi.value),
);
const first = computed(
  () => result.value?.months.find(({ real }) => real !== null) ?? { month: '', nominal: 0, real: null },
);

const graphData = computed<ChartData>(() => ({
  labels: (result.value?.months ?? []).map(({ month }) => monthLabel(month)),
  datasets: [
    {
      label: 'Net worth',
      data: (result.value?.months ?? []).map(({ nominal }) => nominal),
      borderColor: BLUE,
      backgroundColor: BLUE,
      pointRadius: 0,
      tension: 0.2,
    },
    {
      label: "In today's dollars",
      data: (result.value?.months ?? []).map(({ real }) => real),
      borderColor: GREEN,
      backgroundColor: GREEN,
      pointRadius: 0,
      tension: 0.2,
      spanGaps: true,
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
    y: { ticks: { callback: value => axisMoney(Number(value)) } },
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
