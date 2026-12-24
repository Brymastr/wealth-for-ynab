<template>
  <Card>
    <p class="px-1 pb-3 text-lg font-semibold text-white">Regular paycheque over time</p>
    <div class="h-screen-2/5">
      <LineGraph chart-id="regular-pay-graph" :data="graphData" :options="graphOptions" />
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import { format } from 'date-fns';
import Card from '@/components/General/Card.vue';
import LineGraph from '@/components/Graphs/LineGraph.vue';
import { formatCurrency, formatCurrencyCents } from '@/services/helper';
import { BLUE, RED } from '@/colors';
import type { ClassifiedIncome } from '@/types';

const props = defineProps<{
  paycheques: ClassifiedIncome[];
}>();

const KIND_LABEL: Record<string, string> = { espp: 'ESPP', rsu: 'RSU tax righting' };

const graphData = computed<ChartData>(() => {
  // untagged paycheques make the line; ESPP and RSU cheques show as separate dots so they don't bend it
  const regular = props.paycheques.map(({ kind, amount }) => (kind === 'regular' ? amount : null));
  const tagged = props.paycheques.map(({ kind, amount }) => (kind === 'regular' ? null : amount));

  return {
    labels: props.paycheques.map(({ date }) => format(new Date(`${date}T12:00:00`), 'MMM d, yyyy')),
    datasets: [
      {
        label: 'Regular paycheque',
        data: regular,
        borderColor: BLUE,
        backgroundColor: BLUE,
        pointRadius: 2.5,
        pointHoverRadius: 5,
        tension: 0.2,
        spanGaps: true,
      },
      {
        label: 'ESPP or RSU (from memo)',
        data: tagged,
        borderColor: RED,
        backgroundColor: RED,
        showLine: false,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
    ],
  };
});

const graphOptions = computed<ChartOptions>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  // show the nearest paycheque without having to hover exactly on its dot
  interaction: { mode: 'index', intersect: false },
  scales: {
    x: { ticks: { maxTicksLimit: 8 }, grid: { display: false } },
    y: { beginAtZero: false, ticks: { callback: value => formatCurrency(value) } },
  },
  plugins: {
    legend: { display: true, position: 'bottom' },
    tooltip: {
      enabled: true,
      callbacks: {
        label: item => {
          const paycheque = props.paycheques[item.dataIndex];
          const kind = KIND_LABEL[paycheque?.kind ?? ''];
          return `${formatCurrencyCents(item.parsed.y ?? 0)}${kind ? ` (${kind})` : ''}`;
        },
      },
    },
  },
}));
</script>
