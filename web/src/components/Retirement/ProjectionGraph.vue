<template>
  <Card data-testid="retirement-graph">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1 pb-3">
      <div>
        <p class="text-lg font-semibold text-white">Your money by age</p>
        <p class="text-sm text-slate-400">Retiring at {{ props.base.retireAge }}, in today's dollars</p>
      </div>
      <p class="flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-400">
        <span class="inline-flex items-center gap-1.5">
          <span class="inline-block h-2.5 w-4 rounded-sm" :style="{ background: FUTURE_INNER }"></span>Likely
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="inline-block h-2.5 w-4 rounded-sm" :style="{ background: FUTURE_OUTER }"></span>8 in 10
        </span>
        <span
          v-for="(entry, i) of props.compared"
          :key="entry.scenario.id"
          class="inline-flex items-center gap-1.5"
        >
          <span class="inline-block h-0.5 w-4" :style="{ background: scenarioColor(i) }"></span
          >{{ entry.scenario.name || 'Scenario' }}
        </span>
      </p>
    </div>
    <!-- a fixed height: a height tied to the window redraws the chart whenever the window grows taller -->
    <div class="h-72 sm:h-96">
      <LineGraph
        chart-id="retirement-graph-canvas"
        :data="graphData"
        :options="graphOptions"
        :plugins="[marker]"
      />
    </div>
    <p v-if="clipped" class="px-1 pt-2 text-xs text-slate-500">
      In later years the luckiest paths go past the top of the chart.
    </p>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import Card from '@/components/General/Card.vue';
import LineGraph from '@/components/Graphs/LineGraph.vue';
import { FUTURE, FUTURE_INNER, FUTURE_OUTER, GREY } from '@/colors';
import { axisMoney, money } from '@/components/StatsPage/format';
import type { PlanResult, Scenario } from '@/services/retirement';
import { scenarioColor } from './colors';

const props = defineProps<{
  base: PlanResult;
  compared: { scenario: Scenario; result: PlanResult }[];
}>();

const ages = computed(() => props.base.points.map(({ age }) => age));
const series = (key: 'p10' | 'p25' | 'p50' | 'p75' | 'p90') => props.base.points.map(point => point[key]);
const scenarioSeries = (result: PlanResult) =>
  ages.value.map(age => result.points.find(p => p.age === age)?.p50 ?? null);

const graphData = computed<ChartData>(() => ({
  labels: ages.value.map(String),
  datasets: [
    { label: '90th', data: series('p90'), borderWidth: 0, pointRadius: 0, fill: false },
    {
      label: '10th',
      data: series('p10'),
      borderWidth: 0,
      pointRadius: 0,
      backgroundColor: FUTURE_OUTER,
      fill: '-1',
    },
    { label: '75th', data: series('p75'), borderWidth: 0, pointRadius: 0, fill: false },
    {
      label: '25th',
      data: series('p25'),
      borderWidth: 0,
      pointRadius: 0,
      backgroundColor: FUTURE_INNER,
      fill: '-1',
    },
    {
      label: 'Your plan',
      data: series('p50'),
      borderColor: FUTURE,
      borderWidth: 2.5,
      pointRadius: 0,
      tension: 0.2,
      fill: false,
    },
    ...props.compared.map(({ scenario, result }, i) => ({
      label: scenario.name || 'Scenario',
      data: scenarioSeries(result),
      borderColor: scenarioColor(i),
      borderDash: [6, 4],
      borderWidth: 2,
      pointRadius: 0,
      tension: 0.2,
      fill: false,
    })),
  ],
}));

// a faint line at the retirement age
const marker: Plugin = {
  id: 'retirement-marker',
  afterDatasetsDraw(chart) {
    const index = ages.value.indexOf(props.base.retireAge);
    if (index < 0) return;
    const x = chart.scales.x.getPixelForValue(index);
    const { top, bottom } = chart.chartArea;
    const { ctx } = chart;
    ctx.save();
    ctx.strokeStyle = GREY;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.restore();
  },
};

// Lucky paths compound into the tens of millions over a long plan, which would squash the lines that matter. The
// axis stops at a bit under twice the highest middle line (the plan's or a scenario's); the bands can run off
// the top in later years, and a note under the chart says so.
const yMax = computed(() => {
  const middles = [
    ...props.base.points.map(({ p50 }) => p50),
    ...props.compared.flatMap(({ result }) => result.points.map(({ p50 }) => p50)),
  ];
  const top = Math.max(0, ...middles) * 1.8;
  if (top <= 0) return undefined;
  const step = 10 ** Math.floor(Math.log10(top)) / 2;
  return Math.ceil(top / step) * step;
});
const clipped = computed(
  () => yMax.value !== undefined && props.base.points.some(({ p90 }) => p90 > yMax.value!),
);

const graphOptions = computed<ChartOptions>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { mode: 'index', intersect: false },
  scales: {
    x: {
      ticks: { maxTicksLimit: 10, maxRotation: 0 },
      grid: { display: false },
      title: { display: true, text: 'Age' },
    },
    y: { beginAtZero: true, max: yMax.value, ticks: { callback: value => axisMoney(Number(value)) } },
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      enabled: true,
      filter: item => !['90th', '10th', '75th', '25th'].includes(item.dataset.label ?? ''),
      callbacks: {
        title: items => {
          const age = Number(items[0]?.label);
          return age === props.base.retireAge ? `Age ${age}, retiring` : `Age ${age}`;
        },
        label: item => `${item.dataset.label}: ${money(item.parsed.y ?? 0)}`,
        afterBody: items => {
          const point = props.base.points[items[0]?.dataIndex ?? -1];
          return point ? [`Likely: ${money(point.p25)} to ${money(point.p75)}`] : [];
        },
      },
    },
  },
}));
</script>
