<template>
  <Card>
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
import { BLUE } from '@/colors';

// The fill under the line needs Chart.js's Filler plugin
const plugins = [Filler];

// Fades the area under the line from blue to nothing, as on the landing page
function areaFill(context: ScriptableContext<'line'>) {
  const { ctx, chartArea } = context.chart;
  if (!chartArea || !Number.isFinite(chartArea.top) || !Number.isFinite(chartArea.bottom)) {
    return 'rgba(96, 165, 250, 0.15)';
  }
  const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
  gradient.addColorStop(0, 'rgba(96, 165, 250, 0.35)');
  gradient.addColorStop(1, 'rgba(96, 165, 250, 0)');
  return gradient;
}
import { computed, ref } from 'vue';
import type { WorthDate } from '@/types';

const props = defineProps<{
  netWorth: WorthDate[];
  changeGraph?: boolean;
}>();

const emit = defineEmits(['dateHighlighted']);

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

function onHover(event: ChartEvent, elements: ActiveElement[]) {
  if (elements.length === 0) return;

  const index = elements[0].index;
  if (index === selectedDateIndex.value) return;

  selectedDateIndex.value = index;

  const selected = Object.assign({}, props.netWorth[index]);

  selectedDate.value = selected;

  dateHighlighted(selectedDate.value, selectedDateIndex.value);
}

const graphData = computed(() => {
  const labels = props.netWorth.map(({ date }) => formatDate(date));

  const data = props.netWorth.map(({ worth }) => worth);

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
      pointHoverBorderColor: '#0b1220',
      tension: 0.3,
    },
  ];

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
    events: ['mousemove', 'click'],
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
    },
  };

  return options;
});
</script>
