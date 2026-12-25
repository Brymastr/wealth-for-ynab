<template>
  <Card>
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1 pb-3">
      <p class="text-lg font-semibold text-white">{{ props.title }}</p>
      <p class="text-sm text-slate-400">
        <span class="mr-3 inline-flex items-center gap-1.5">
          <span class="inline-block h-2.5 w-4 rounded-sm" :style="{ background: INNER }"></span>Likely (50%)
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="inline-block h-2.5 w-4 rounded-sm" :style="{ background: OUTER }"></span>Possible (90%)
        </span>
      </p>
    </div>
    <!-- a fixed height: a height tied to the window redraws the chart whenever the window grows taller -->
    <div class="h-72 sm:h-80">
      <LineGraph :chart-id="props.chartId" :data="graphData" :options="graphOptions" />
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Chart, Filler, type ChartData, type ChartOptions } from 'chart.js';
import Card from '@/components/General/Card.vue';
import LineGraph from '@/components/Graphs/LineGraph.vue';
import { formatCurrency } from '@/services/helper';
import { BLUE, GREEN } from '@/colors';
import type { Spread } from '@/services/cashFlow';

// the cone fills the space between two lines
Chart.register(Filler);

const INNER = 'rgba(96, 165, 250, 0.38)'; // blue-400
const OUTER = 'rgba(96, 165, 250, 0.14)';

export interface ConePoint extends Partial<Spread> {
  label: string;
  /** What really happened, for the past. */
  actual?: number;
}

const props = defineProps<{
  title: string;
  chartId: string;
  points: ConePoint[];
  /** Draw a line at zero. */
  zeroLine?: boolean;
}>();

const values = (key: keyof Spread) => props.points.map(point => point[key] ?? null);

const graphData = computed<ChartData>(() => ({
  labels: props.points.map(({ label }) => label),
  datasets: [
    { label: 'High (95th)', data: values('p95'), borderWidth: 0, pointRadius: 0, fill: false },
    {
      label: 'Low (5th)',
      data: values('p5'),
      borderWidth: 0,
      pointRadius: 0,
      backgroundColor: OUTER,
      fill: '-1',
    },
    { label: 'Upper likely (75th)', data: values('p75'), borderWidth: 0, pointRadius: 0, fill: false },
    {
      label: 'Lower likely (25th)',
      data: values('p25'),
      borderWidth: 0,
      pointRadius: 0,
      backgroundColor: INNER,
      fill: '-1',
    },
    {
      label: 'Middle',
      data: values('p50'),
      borderColor: BLUE,
      borderDash: [6, 4],
      borderWidth: 2,
      pointRadius: 0,
      fill: false,
    },
    {
      label: 'Actual',
      data: props.points.map(({ actual }) => actual ?? null),
      borderColor: GREEN,
      backgroundColor: GREEN,
      borderWidth: 2,
      pointRadius: 2.5,
      tension: 0.2,
      fill: false,
    },
  ],
}));

const graphOptions = computed<ChartOptions>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  // drawn at once: right after switching plans, the shared animation loop can run late and leave the cone
  // squashed against the left edge for a while
  animation: false,
  interaction: { mode: 'index', intersect: false },
  scales: {
    x: { ticks: { maxTicksLimit: 9, maxRotation: 0 }, grid: { display: false } },
    y: {
      ticks: { callback: value => formatCurrency(value) },
      grid: {
        color: context =>
          props.zeroLine && context.tick?.value === 0
            ? 'rgba(251, 113, 133, 0.6)'
            : 'rgba(148, 163, 184, 0.12)',
      },
    },
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      enabled: true,
      // one line for each range instead of a line for each edge of the cone
      filter: item => ['Middle', 'Actual'].includes(item.dataset.label ?? '') && item.parsed.y !== null,
      callbacks: {
        label: item => {
          const point = props.points[item.dataIndex];
          if (item.dataset.label === 'Actual') return `Actual: ${formatCurrency(item.parsed.y ?? 0, true)}`;
          if (point?.p5 === undefined || point.p5 === point.p95) return '';
          return `Middle: ${formatCurrency(point.p50 ?? 0, true)}`;
        },
        afterBody: items => {
          const point = props.points[items[0]?.dataIndex ?? -1];
          if (point?.p5 === undefined || point.p5 === point.p95) return [];
          return [
            `Likely: ${formatCurrency(point.p25 ?? 0, true)} to ${formatCurrency(point.p75 ?? 0, true)}`,
            `Possible: ${formatCurrency(point.p5, true)} to ${formatCurrency(point.p95 ?? 0, true)}`,
          ];
        },
      },
    },
  },
}));
</script>
