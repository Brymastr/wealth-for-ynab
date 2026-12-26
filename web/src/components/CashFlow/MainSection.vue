<template>
  <section class="grid grid-cols-2 xl:grid-cols-4 gap-5 xl:container py-5 mx-3 xl:mx-auto">
    <!-- not enough history yet -->
    <Card
      v-if="forecast.status === 'not-enough'"
      class="col-span-2 xl:col-span-4"
      data-testid="cash-flow-not-enough"
    >
      <p class="px-1 pb-2 text-lg font-semibold text-white">Not enough history for a forecast yet</p>
      <p class="px-1 text-slate-400">
        The forecast learns from whole months of this plan's money coming in and going out, and it needs at
        least
        {{ MIN_MONTHS }}. This plan has {{ monthCount }}. Check back
        {{ readyMonth ? `after ${readyMonth}` : 'in a few months' }}.
      </p>
    </Card>

    <template v-else>
      <p
        v-if="forecast.status === 'short'"
        class="col-span-2 xl:col-span-4 rounded-lg bg-white/[0.04] px-3 py-2 text-sm text-slate-300 ring-1 ring-white/10"
        data-testid="cash-flow-short"
      >
        This forecast learns from {{ monthCount }} months of history. Until there's a full year, it hasn't
        seen every season (a December of gifts, a summer trip), so treat the range as rough.
      </p>

      <p
        v-if="risk"
        class="col-span-2 xl:col-span-4 rounded-lg bg-rose-400/10 px-3 py-2 text-sm text-rose-200 ring-1 ring-rose-400/30"
        data-testid="cash-flow-risk"
      >
        {{ riskText }}
      </p>

      <Kpi label="Cash today" :value="money(data.cashBalance)" :detail="accountsText" />
      <Kpi
        :label="`Likely by ${monthName(last.month)}`"
        :value="money(last.p50)"
        :detail="`Between ${money(last.p25)} and ${money(last.p75)}`"
      />
      <Kpi
        label="Average month"
        :value="signed(forecast.typical.net)"
        :detail="`${money(forecast.typical.income)} in, ${money(-forecast.typical.spending - forecast.typical.saving)} out`"
      />
      <Kpi
        label="Chance of going below $0"
        :value="percent(forecast.chanceBelowZero)"
        :detail="`At any month end in the next ${horizon} months`"
      />

      <ConeGraph
        class="col-span-2 xl:col-span-4"
        title="Cash in your budget accounts"
        chart-id="cash-flow-balance-graph"
        :points="balancePoints"
        zero-line
      />
      <ConeGraph
        class="col-span-2 xl:col-span-2"
        title="Money coming in each month"
        chart-id="cash-flow-income-graph"
        :points="incomePoints"
      />
      <OneOffs class="col-span-2 xl:col-span-2" :forecast="forecast" />
      <MonthsTable class="col-span-2 xl:col-span-4" :months="forecast.months" />
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { format } from 'date-fns';
import Card from '@/components/General/Card.vue';
import Kpi from '@/components/Income/Kpi.vue';
import ConeGraph, { type ConePoint } from '@/components/CashFlow/ConeGraph.vue';
import OneOffs from '@/components/CashFlow/OneOffs.vue';
import MonthsTable from '@/components/CashFlow/MonthsTable.vue';
import { formatCurrency } from '@/services/helper';
import { MIN_MONTHS, type CashFlowForecast } from '@/services/cashFlow';
import type { CashFlowData } from '@/types';

const props = defineProps<{
  data: CashFlowData;
  forecast: CashFlowForecast;
  horizon: number;
}>();

const money = (value: number) => formatCurrency(value, true);
const signed = (value: number) => `${value > 0 ? '+' : ''}${money(value)}`;
const percent = (share: number) => (share > 0 && share < 0.01 ? 'Under 1%' : `${Math.round(share * 100)}%`);
const monthName = (month: string) => format(new Date(`${month}-15T12:00:00`), 'MMMM yyyy');
const shortMonth = (month: string) => format(new Date(`${month}-15T12:00:00`), 'MMM yyyy');

const monthCount = computed(() => props.forecast.months.length);
const last = computed(() => props.forecast.balance[props.forecast.balance.length - 1]);

const readyMonth = computed(() => {
  const latest = props.forecast.months[props.forecast.months.length - 1]?.month;
  if (latest === undefined) return null;
  const [year, month] = latest.split('-').map(Number);
  const ready = new Date(year, month - 1 + (MIN_MONTHS - monthCount.value), 15);
  return format(ready, 'MMMM yyyy');
});

const accountsText = computed(() => {
  const count = props.data.accountCount;
  return `Across ${count} budget ${count === 1 ? 'account' : 'accounts'}`;
});

const risk = computed(() => props.forecast.chanceBelowZero >= 0.05);
const riskText = computed(() => {
  const month = props.forecast.firstRiskyMonth;
  const when = month ? ` It's most likely to get tight from ${monthName(month)}.` : '';
  return `About ${percent(props.forecast.chanceBelowZero)} of the possible futures go below $0 at a month end in the next ${props.horizon} months.${when}`;
});

// the past year as it happened, then the cone from today
const balancePoints = computed<ConePoint[]>(() => {
  const history = props.forecast.history;
  const past: ConePoint[] = history.slice(0, -1).map(({ month, balance }) => ({
    label: shortMonth(month),
    actual: balance,
  }));
  const future: ConePoint[] = props.forecast.balance.map((point, i) => ({
    label: i === 0 ? 'Today' : shortMonth(point.month),
    p5: point.p5,
    p25: point.p25,
    p50: point.p50,
    p75: point.p75,
    p95: point.p95,
    actual: i === 0 ? point.p50 : undefined,
  }));
  return [...past, ...future];
});

const incomePoints = computed<ConePoint[]>(() => {
  const months = props.forecast.months.slice(-12);
  const past: ConePoint[] = months.map(({ month, income }, i) => {
    // the last real month joins the cone, so the line runs into it
    const joins = i === months.length - 1;
    const rounded = Math.round(income);
    return {
      label: shortMonth(month),
      actual: rounded,
      ...(joins ? { p5: rounded, p25: rounded, p50: rounded, p75: rounded, p95: rounded } : {}),
    };
  });
  const future: ConePoint[] = props.forecast.income.map(point => ({
    label: shortMonth(point.month),
    p5: point.p5,
    p25: point.p25,
    p50: point.p50,
    p75: point.p75,
    p95: point.p95,
  }));
  return [...past, ...future];
});
</script>
