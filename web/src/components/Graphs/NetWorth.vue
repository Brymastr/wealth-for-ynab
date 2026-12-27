<template>
  <Card @pointerleave="letGo">
    <LineGraph
      chart-id="monthly-net-worth-graph"
      class="cursor-pointer"
      :data="graphData"
      :options="graphOptions"
      :plugins="plugins"
    />
  </Card>
</template>

<script setup lang="ts">
import Card from '@/components/General/Card.vue';
import LineGraph from '@/components/Graphs/LineGraph.vue';
import { formatCurrency, formatDate } from '../../services/helper';
import {
  Filler,
  type ChartData,
  type ChartOptions,
  type ChartDataset,
  type ChartEvent,
  type ActiveElement,
  type ScriptableContext,
} from 'chart.js';
import { BLUE, FUTURE, FUTURE_OUTER, mainFill } from '@/colors';
import { lookAtLoad } from '@/composables/look';
import { horizonLines } from './horizonLines';
import type { ProjectedMonth } from '@/services/projection';

// Horizon adds a crosshair, a today line and a coral projection; the current look stays as it was
const horizon = lookAtLoad === 'horizon';

// The fill under the line needs Chart.js's Filler plugin
const plugins = horizon ? [Filler, horizonLines] : [Filler];

// Fades the area under the line from blue to nothing, as on the landing page
function areaFill(context: ScriptableContext<'line'>) {
  const { ctx, chartArea } = context.chart;
  if (!chartArea || !Number.isFinite(chartArea.top) || !Number.isFinite(chartArea.bottom)) {
    return mainFill(0.15);
  }
  const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
  gradient.addColorStop(0, mainFill(0.35));
  gradient.addColorStop(1, mainFill(0));
  return gradient;
}
import { computed, ref } from 'vue';
import type { WorthDate } from '@/types';

const props = defineProps<{
  netWorth: WorthDate[];
  changeGraph?: boolean;
  /** Months after the latest one (Horizon only), drawn as a dashed coral line with its likely band. */
  projection?: ProjectedMonth[];
}>();

const emit = defineEmits<{ dateHighlighted: [item: WorthDate]; hovering: [hovering: boolean] }>();

const projected = computed(() => (horizon ? (props.projection ?? []) : []));

const selectedDate = ref<WorthDate>(props.netWorth[props.netWorth.length - 1]);
const selectedDateIndex = ref<number>(props.netWorth.length - 1);

function tickCallback(tickValue: string | number) {
  return formatCurrency(tickValue, false);
}

function dateHighlighted(highlighted: WorthDate, index: number) {
  highlighted.index = index;
  selectedDate.value = highlighted;
  emit('dateHighlighted', highlighted);
}

// a projected month, as the summary shows it: its middle, the month before it and its likely range
function projectedItem(index: number): WorthDate {
  const month = projected.value[index - props.netWorth.length];
  const before =
    index - 1 < props.netWorth.length
      ? props.netWorth[props.netWorth.length - 1]
      : projected.value[index - 1 - props.netWorth.length];
  return {
    date: month.date,
    worth: month.worth,
    previous: { date: before.date, worth: before.worth },
    projected: { low: month.low, high: month.high },
  };
}

// Horizon: letting go (the pointer leaves the chart's card, or a finger lifts) goes back to the latest month.
// Chart.js only reports hovers inside the plot, so this listens on the card itself.
function letGo() {
  if (!horizon) return;
  const latest = props.netWorth.length - 1;
  emit('hovering', false);
  if (selectedDateIndex.value !== latest) {
    selectedDateIndex.value = latest;
    dateHighlighted(Object.assign({}, props.netWorth[latest]), latest);
  }
}

function onHover(_event: ChartEvent, elements: ActiveElement[]) {
  if (elements.length === 0) return;
  if (horizon) emit('hovering', true);

  const index = elements[0].index;
  if (index === selectedDateIndex.value) return;

  selectedDateIndex.value = index;

  const selected =
    index >= props.netWorth.length ? projectedItem(index) : Object.assign({}, props.netWorth[index]);

  selectedDate.value = selected;

  dateHighlighted(selectedDate.value, selectedDateIndex.value);
}

const graphData = computed(() => {
  const future = projected.value;
  const labels = [...props.netWorth, ...future].map(({ date }) => formatDate(date));

  const data: (number | null)[] = [...props.netWorth.map(({ worth }) => worth), ...future.map(() => null)];

  const datasets: ChartDataset[] = [
    {
      label: 'Monthly Net Worth',
      data,
      fill: 'start',
      backgroundColor: areaFill,
      borderColor: BLUE,
      borderWidth: 2.5,
      pointBackgroundColor: BLUE,
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHoverBorderWidth: 2,
      pointHoverBorderColor: horizon ? '#0d0d0e' : '#0b1220',
      tension: 0.3,
    },
  ];

  if (future.length > 0) {
    // the projection starts at the latest month, so the dashed line joins the solid one
    const lead = props.netWorth.map((_, i) =>
      i === props.netWorth.length - 1 ? props.netWorth[i].worth : null,
    );
    const band = (key: 'low' | 'high') => [...lead, ...future.map(month => month[key])];
    datasets.push(
      {
        label: 'Likely high',
        data: band('high'),
        borderWidth: 0,
        pointRadius: 0,
        pointHoverRadius: 0,
        fill: false,
      },
      {
        label: 'Likely low',
        data: band('low'),
        borderWidth: 0,
        pointRadius: 0,
        pointHoverRadius: 0,
        backgroundColor: FUTURE_OUTER,
        fill: '-1',
      },
      {
        label: 'Projected',
        data: [...lead, ...future.map(({ worth }) => worth)],
        borderColor: FUTURE,
        borderDash: [5, 4],
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointBackgroundColor: FUTURE,
        pointHoverBorderWidth: 2,
        pointHoverBorderColor: '#0d0d0e',
        tension: 0.3,
        fill: false,
      },
    );
  }

  const chartData: ChartData = { labels, datasets };

  return chartData;
});

const graphOptions = computed(() => {
  const options: ChartOptions = {
    layout: {
      padding: {
        top: 20,
        right: 10,
        left: 10,
      },
    },
    responsive: true,
    maintainAspectRatio: false,
    events: horizon
      ? ['mousemove', 'mouseout', 'click', 'touchstart', 'touchmove', 'touchend']
      : ['mousemove', 'click'],
    // Horizon: a short ease, so a new range reads as the chart zooming rather than bouncing
    ...(horizon ? { animation: { duration: 420, easing: 'easeOutQuart' as const } } : {}),
    hover: {
      mode: 'index',
      intersect: false,
    },
    onHover,
    elements: {
      point: {
        pointStyle: 'circle',
        borderWidth: 0,
        backgroundColor: BLUE,
      },
    },
    scales: {
      y: {
        beginAtZero: false,
        position: 'right',
        ticks: {
          callback: tickCallback,
          mirror: true,
          labelOffset: -9,
          padding: 0,
          maxTicksLimit: 5,
          z: 100,
          font: { size: 11 },
        },
        border: { display: false },
        grid: { drawTicks: false },
      },
      x: {
        ticks: {
          maxTicksLimit: 6,
          maxRotation: 0,
          font: { size: 11 },
        },
        border: { display: false },
        grid: {
          display: false,
        },
      },
    },
    plugins: {
      tooltip: {
        enabled: false,
      },
      legend: {
        display: false,
      },
      ...(horizon
        ? {
            hzLines:
              projected.value.length > 0 ? { today: props.netWorth.length - 1, todayLabel: 'Today' } : {},
          }
        : {}),
    },
  };

  return options;
});
</script>
