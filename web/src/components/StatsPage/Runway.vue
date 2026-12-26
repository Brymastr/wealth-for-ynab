<template>
  <p v-if="!result" class="px-1 py-5 text-lg text-slate-400">
    Runway shows up once this plan has a finished month of spending.
  </p>

  <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-3">
    <Kpi label="Runway" :value="duration(result.months)" :detail="mainDetail" data-testid="runway-months" />
    <Kpi
      label="After paying off your cards"
      :value="duration(result.monthsAfterCards)"
      :detail="`${money(result.cash + result.cards)} once ${money(-result.cards)} on cards is paid`"
    />
    <Kpi
      label="Average monthly spending"
      :value="money(result.monthlySpending)"
      :detail="`Over the last ${RUNWAY_MONTHS} finished months`"
    />

    <Card class="lg:col-span-3">
      <p class="px-1 text-lg font-semibold text-white">Runway over time</p>
      <p class="px-1 pb-3 text-sm text-slate-400">
        Months your cash accounts would cover at the spending of the {{ RUNWAY_MONTHS }} months before. Cash
        is what's grouped as Cash on the Net worth mix tab.
      </p>
      <div class="h-screen-2/5">
        <LineGraph chart-id="runway-graph" :data="graphData" :options="graphOptions" />
      </div>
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
import { RUNWAY_MONTHS, runway } from '@/services/stats';
import { BLUE, GREY } from '@/colors';
import { duration, money, monthLabel } from './format';

const { data, groups } = useStats();

const result = computed(() => runway(data.value?.months ?? [], data.value?.accounts ?? [], groups.value));
const history = computed(() => (result.value?.history ?? []).slice(-36));

const mainDetail = computed(() => {
  const months = result.value?.months ?? null;
  const cash = money(result.value?.cash ?? 0);
  if (months === null) return `${cash} in cash`;
  if (months >= 6) return `${cash} in cash. Six months is a common goal, and you're past it.`;
  if (months >= 3) return `${cash} in cash. Three to six months is a common goal.`;
  return `${cash} in cash, under the three months many people aim for`;
});

const graphData = computed<ChartData>(() => ({
  labels: history.value.map(({ month }) => monthLabel(month)),
  datasets: [
    {
      label: 'Months of runway',
      data: history.value.map(({ months }) => (months === null ? null : Math.round(months * 10) / 10)),
      borderColor: BLUE,
      backgroundColor: 'rgba(96, 165, 250, 0.15)',
      fill: 'origin',
      pointRadius: 0,
      tension: 0.3,
      spanGaps: true,
    },
    {
      label: 'Six months',
      data: history.value.map(() => 6),
      borderColor: GREY,
      borderDash: [6, 6],
      pointRadius: 0,
      fill: false,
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
    y: { beginAtZero: true, ticks: { callback: value => `${value} mo` } },
  },
  plugins: {
    legend: { display: true, position: 'bottom' },
    tooltip: { enabled: true, callbacks: { label: item => `${item.dataset.label}: ${item.parsed.y}` } },
  },
}));
</script>
