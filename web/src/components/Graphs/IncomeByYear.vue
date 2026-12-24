<template>
  <Card>
    <p class="px-1 pb-3 text-lg font-semibold text-white">Income by year</p>
    <div class="h-screen-2/5">
      <BarGraph chart-id="income-by-year-graph" :data="graphData" :options="graphOptions" />
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import Card from '@/components/General/Card.vue';
import BarGraph from '@/components/Graphs/BarGraph.vue';
import { formatCurrency, formatCurrencyCents } from '@/services/helper';
import { BLUE, GREEN, GREY } from '@/colors';
import type { IncomeYear } from '@/types';

const props = defineProps<{
  years: IncomeYear[];
}>();

const graphData = computed<ChartData>(() => ({
  labels: props.years.map(({ year }) => `${year}`),
  datasets: [
    { label: 'Regular pay', data: props.years.map(({ regular }) => regular), backgroundColor: BLUE },
    { label: 'Bonus', data: props.years.map(({ bonus }) => bonus), backgroundColor: GREEN },
    { label: 'Extra', data: props.years.map(({ extra }) => extra), backgroundColor: GREY },
  ],
}));

const graphOptions = computed<ChartOptions>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    x: { stacked: true, grid: { display: false } },
    y: { stacked: true, ticks: { callback: value => formatCurrency(value) } },
  },
  plugins: {
    legend: { display: true, position: 'bottom' },
    tooltip: {
      enabled: true,
      mode: 'index',
      intersect: false,
      callbacks: {
        label: item => `${item.dataset.label}: ${formatCurrencyCents(item.parsed.y ?? 0)}`,
      },
    },
  },
}));
</script>
