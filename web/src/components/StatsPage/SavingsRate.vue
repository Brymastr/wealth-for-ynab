<template>
  <div class="grid grid-cols-1 gap-5 lg:grid-cols-3">
    <Kpi
      label="Savings rate, last 12 months"
      :value="percent(summary.last12)"
      :detail="last12Detail"
      data-testid="savings-last12"
    />
    <Kpi :label="`Savings rate in ${year}`" :value="percent(summary.thisYear)" detail="So far this year" />
    <Kpi label="Savings rate, all time" :value="percent(summary.allTime)" :detail="`Since ${firstMonth}`" />

    <Card class="lg:col-span-3">
      <p class="px-1 text-lg font-semibold text-white">Share of income kept each month</p>
      <p class="px-1 pb-3 text-sm text-slate-400">
        Income minus spending, over income. Money moved into tracking accounts counts as kept, and so does
        paying down a loan's principal.
      </p>
      <div class="h-screen-2/5">
        <BarGraph chart-id="savings-rate-graph" :data="graphData" :options="graphOptions" />
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import Card from '@/components/General/Card.vue';
import Kpi from '@/components/Income/Kpi.vue';
import BarGraph from '@/components/Graphs/BarGraph.vue';
import useStats from '@/composables/stats';
import { fullMonths, savingsRates, savingsSummary } from '@/services/stats';
import { BLUE, GREEN, RED } from '@/colors';
import { monthLabel, percent } from './format';

const { data } = useStats();
const year = new Date().getFullYear();

const months = computed(() => data.value?.months ?? []);
const summary = computed(() => savingsSummary(months.value));
const rates = computed(() => savingsRates(fullMonths(months.value)).slice(-36));
const firstMonth = computed(() => (months.value[0] ? monthLabel(months.value[0].month) : ''));

const last12Detail = computed(() => {
  const { last12, yearBefore, last12Months } = summary.value;
  if (last12Months < 12) return `Over the ${last12Months} months so far`;
  if (last12 === null || yearBefore === null) return 'The 12 months before this one';
  const points = Math.round((last12 - yearBefore) * 100);
  if (points === 0) return 'The same as the year before';
  return `${Math.abs(points)} point${Math.abs(points) === 1 ? '' : 's'} ${points > 0 ? 'higher' : 'lower'} than the year before`;
});

const graphData = computed<ChartData>(() => ({
  labels: rates.value.map(({ month }) => monthLabel(month)),
  datasets: [
    {
      type: 'line',
      label: '12-month savings rate',
      data: rates.value.map(({ rolling }) => (rolling === null ? null : rolling * 100)),
      borderColor: GREEN,
      backgroundColor: GREEN,
      pointRadius: 0,
      tension: 0.3,
      spanGaps: true,
    },
    {
      type: 'bar',
      label: 'Monthly savings rate',
      data: rates.value.map(({ rate }) => (rate === null ? null : Math.max(-100, rate * 100))),
      backgroundColor: rates.value.map(({ rate }) => ((rate ?? 0) < 0 ? RED : BLUE)),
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
    y: { ticks: { callback: value => `${value}%` } },
  },
  plugins: {
    legend: { display: true, position: 'bottom' },
    tooltip: {
      enabled: true,
      callbacks: {
        label: item => `${item.dataset.label}: ${Math.round(item.parsed.y ?? 0)}%`,
      },
    },
  },
}));
</script>
