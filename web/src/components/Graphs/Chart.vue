<template>
  <div class="relative h-full w-full">
    <canvas :id="props.chartId" class="absolute h-full w-full"></canvas>
  </div>
</template>

<script setup lang="ts">
import {
  Chart,
  type ChartOptions,
  type ChartData,
  LinearScale,
  CategoryScale,
  LineController,
  PointElement,
  LineElement,
  BarElement,
  BarController,
  Tooltip,
  Legend,
  Filler,
  type ChartType,
  type ChartConfiguration,
  type Plugin,
} from 'chart.js';

import { onBeforeUnmount, onMounted, watch } from 'vue';
import { GRID, TICK } from '@/colors';
Chart.register(LinearScale);
Chart.register(CategoryScale);
Chart.register(LineController);
Chart.register(BarController);
Chart.register(PointElement);
Chart.register(LineElement);
Chart.register(BarElement);
// Tooltip and Legend are registered for the income charts; every other chart turns them off in its own options
Chart.register(Tooltip);
Chart.register(Legend);
// Filler draws the stacked areas on the stats page
Chart.register(Filler);

// The app is dark: chart text in slate-400, grid lines faint, tooltips like the landing page's
Chart.defaults.color = TICK;
Chart.defaults.borderColor = GRID;
Object.assign(Chart.defaults.plugins.tooltip, {
  backgroundColor: 'rgba(15, 23, 42, 0.95)',
  borderColor: 'rgba(148, 163, 184, 0.25)',
  borderWidth: 1,
  titleColor: '#e2e8f0',
  bodyColor: '#cbd5e1',
  padding: 10,
  cornerRadius: 8,
});
Chart.defaults.plugins.legend.labels.usePointStyle = true;

const props = defineProps<{
  data: ChartData;
  chartId: string;
  options: ChartOptions;
  type: ChartType;
  plugins?: Plugin[];
}>();

let chart: Chart;

onMounted(() => {
  const { type, data, options, plugins } = props;

  const chartConfig: ChartConfiguration = {
    type,
    data,
    options,
    plugins,
  };

  chart = new Chart(props.chartId, chartConfig);
});

// Charts share one animation loop; a chart left behind on a page that's gone can stall the charts on the next one
onBeforeUnmount(() => chart?.destroy());

watch(
  () => props.data,
  newData => {
    if (chart !== undefined) {
      chart.data = newData;
      chart.update();
    }
  },
);
watch(
  () => props.options,
  newData => {
    if (chart !== undefined) {
      chart.options = newData;
      chart.update();
    }
  },
);
</script>
