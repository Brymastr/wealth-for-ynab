<template>
  <Spinner v-if="!incomeLoaded">Loading income...</Spinner>

  <p v-else-if="!result" class="px-1 py-5 text-lg text-slate-400">
    Income stability uses the paycheques on the Income page. None have come in yet in a finished month.
  </p>

  <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-3">
    <Kpi
      label="Base pay"
      :value="result.label"
      :detail="paychequeDetail"
      data-testid="income-stability-label"
    />
    <Kpi
      label="Average base pay a month"
      :value="money(result.averageBase)"
      :detail="
        result.lowestBase
          ? `Lowest was ${money(result.lowestBase.base)} in ${monthLabel(result.lowestBase.month)}`
          : ''
      "
    />
    <Kpi
      label="Bonuses, RSUs and extras"
      :value="percent(result.variableShare)"
      :detail="`Of income, about ${money(result.averageVariable)} a month`"
    />

    <Card class="lg:col-span-3">
      <p class="px-1 text-lg font-semibold text-white">Income each month</p>
      <p class="px-1 pb-3 text-sm text-slate-400">
        From {{ sourceNames }}{{ sourceNames.endsWith('.') ? '' : '.' }} A paycheque with RSU tax righting
        counts its usual amount as base pay and the rest as extra. Averages cover the last 12 finished months,
        and you can change the payees on the Income page.
      </p>
      <div class="h-screen-2/5">
        <BarGraph chart-id="income-stability-graph" :data="graphData" :options="graphOptions" />
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import Card from '@/components/General/Card.vue';
import Kpi from '@/components/Income/Kpi.vue';
import Spinner from '@/components/General/Spinner.vue';
import BarGraph from '@/components/Graphs/BarGraph.vue';
import useBackend from '@/composables/backend';
import useIncome from '@/composables/income';
import { LoadingStatus } from '@/composables/types';
import { incomeStability } from '@/services/stats';
import { formatCurrencyCents } from '@/services/helper';
import { BLUE, GREEN } from '@/colors';
import { axisMoney, money, monthLabel, percent } from './format';

const { activeBackend } = useBackend();
const { loaded: incomeLoaded, deposits, selectedSources, loadData } = useIncome();

// the Income page's data; load it here if that page hasn't been opened
watch(
  () => [activeBackend.value.selectedBudgetId.value, incomeLoaded.value] as const,
  ([budgetId, loaded]) => {
    const idle = activeBackend.value.loadingIncomeStatus.value !== LoadingStatus.loading;
    if (budgetId && !loaded && idle) loadData();
  },
  { immediate: true },
);

const result = computed(() => incomeStability(deposits.value));

const paychequeDetail = computed(() => {
  const r = result.value;
  if (!r || r.paychequeVariation === null) return '';
  return `Each paycheque varies ${percent(r.paychequeVariation)}; by month, ${percent(r.baseVariation)} with third-paycheque months`;
});
const sourceNames = computed(
  () => selectedSources.value.map(({ payeeName }) => payeeName).join(' and ') || 'your paycheques',
);

const graphData = computed<ChartData>(() => ({
  labels: (result.value?.months ?? []).map(({ month }) => monthLabel(month)),
  datasets: [
    { label: 'Base pay', data: (result.value?.months ?? []).map(({ base }) => base), backgroundColor: BLUE },
    {
      label: 'Bonuses, RSUs and extras',
      data: (result.value?.months ?? []).map(({ variable }) => variable),
      backgroundColor: GREEN,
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
    x: { stacked: true, grid: { display: false }, ticks: { maxTicksLimit: 8 } },
    y: { stacked: true, ticks: { callback: value => axisMoney(Number(value)) } },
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
