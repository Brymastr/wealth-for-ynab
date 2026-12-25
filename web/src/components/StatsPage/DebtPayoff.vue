<template>
  <p v-if="rows.length === 0" class="px-1 py-5 text-lg text-slate-400">
    No open account in this plan owes money. Nothing to pay off.
  </p>

  <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-3">
    <Card class="lg:col-span-3">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="px-1 text-lg font-semibold text-white">{{ headline }}</p>
          <p class="px-1 text-sm text-slate-400">{{ subline }}</p>
        </div>
        <label class="flex items-center gap-2 text-sm text-slate-300">
          Extra each month
          <input
            type="number"
            min="0"
            step="50"
            class="w-28 rounded-lg bg-slate-900 px-2 py-1.5 text-slate-100 ring-1 ring-white/15"
            :value="settings.extraPayment"
            data-testid="extra-payment"
            @change="setExtra(($event.target as HTMLInputElement).value)"
          />
        </label>
      </div>

      <div v-if="plans" class="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2">
        <div
          v-for="plan of [plans.avalanche, plans.snowball]"
          :key="plan.strategy"
          class="rounded-xl bg-white/[0.03] p-4 ring-1"
          :class="plan.strategy === better ? 'ring-emerald-400/40' : 'ring-white/10'"
          :data-testid="`plan-${plan.strategy}`"
        >
          <p class="font-semibold text-white">
            {{ plan.strategy === 'avalanche' ? 'Avalanche' : 'Snowball' }}
            <span class="font-normal text-slate-400">{{
              plan.strategy === 'avalanche' ? 'highest rate first' : 'smallest balance first'
            }}</span>
          </p>
          <p class="pt-2 text-2xl font-semibold text-white tabular-nums">{{ finish(plan.months) }}</p>
          <p class="text-sm text-slate-400 tabular-nums">
            {{ money(plan.totalInterest) }} in interest{{ plan.months ? `, ${duration(plan.months)}` : '' }}
          </p>
          <ol class="pt-3 text-sm text-slate-300">
            <li v-for="payoff of plan.payoffs" :key="payoff.debtId" class="flex justify-between gap-2 py-0.5">
              <span class="truncate">{{ nameOf(payoff.debtId) }}</span>
              <span class="shrink-0 text-slate-400 tabular-nums">{{
                monthLabel(monthFromNow(payoff.month))
              }}</span>
            </li>
          </ol>
        </div>
      </div>
    </Card>

    <Card class="lg:col-span-2">
      <p class="px-1 pb-3 text-lg font-semibold text-white">Total owed over time</p>
      <div class="h-screen-2/5">
        <LineGraph chart-id="debt-payoff-graph" :data="graphData" :options="graphOptions" />
      </div>
    </Card>

    <Card>
      <p class="px-1 text-lg font-semibold text-white">Your debts</p>
      <p class="px-1 pb-3 text-sm text-slate-400">
        YNAB has rates and payments for loans but not for cards. Fill in what's missing, and it's saved to
        your account.
      </p>
      <ul class="flex flex-col gap-3">
        <li
          v-for="row of rows"
          :key="row.account.id"
          class="rounded-lg px-1"
          :data-testid="`debt-${row.account.id}`"
        >
          <div class="flex justify-between gap-2">
            <p class="truncate text-slate-200">{{ row.account.name }}</p>
            <p class="shrink-0 text-slate-300 tabular-nums">{{ money(row.owed) }}</p>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-1">
            <label class="text-xs text-slate-500">
              Rate (%){{ row.rateFrom === 'ynab' ? ', from YNAB' : '' }}
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                class="mt-0.5 w-full rounded-lg bg-slate-900 px-2 py-1 text-sm text-slate-100 ring-1"
                :class="row.rate === null ? 'ring-amber-400/60' : 'ring-white/15'"
                :value="row.rate ?? ''"
                :placeholder="row.rate === null ? 'Add a rate' : ''"
                :aria-label="`Interest rate for ${row.account.name}`"
                @change="setTerms(row.account.id, 'rate', ($event.target as HTMLInputElement).value)"
              />
            </label>
            <label class="text-xs text-slate-500">
              Payment{{
                row.paymentFrom === 'guess' ? ', a guess' : row.paymentFrom === 'ynab' ? ', from YNAB' : ''
              }}
              <input
                type="number"
                min="0"
                step="10"
                class="mt-0.5 w-full rounded-lg bg-slate-900 px-2 py-1 text-sm text-slate-100 ring-1 ring-white/15"
                :value="row.minimumPayment"
                :aria-label="`Minimum payment for ${row.account.name}`"
                @change="
                  setTerms(row.account.id, 'minimumPayment', ($event.target as HTMLInputElement).value)
                "
              />
            </label>
          </div>
        </li>
      </ul>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import Card from '@/components/General/Card.vue';
import LineGraph from '@/components/Graphs/LineGraph.vue';
import useStats from '@/composables/stats';
import { debtRows, simulatePayoff, type Debt } from '@/services/debt';
import { formatCurrencyCents } from '@/services/helper';
import { monthKey } from '@/services/stats';
import { BLUE, GREEN } from '@/colors';
import type { DebtTerms } from '@/statsTypes';
import { axisMoney, duration, money, monthLabel } from './format';

const { data, settings, save } = useStats();

const rows = computed(() => debtRows(data.value?.accounts ?? [], settings.value));
const ready = computed(() => rows.value.filter(row => row.rate !== null));
const missing = computed(() => rows.value.filter(row => row.rate === null));

const plans = computed(() => {
  if (ready.value.length === 0) return null;
  const debts: Debt[] = ready.value.map(row => ({
    id: row.account.id,
    name: row.account.name,
    type: row.account.type,
    balance: row.owed,
    rate: row.rate as number,
    minimumPayment: row.minimumPayment,
  }));
  return {
    avalanche: simulatePayoff(debts, settings.value.extraPayment, 'avalanche'),
    snowball: simulatePayoff(debts, settings.value.extraPayment, 'snowball'),
  };
});

const better = computed(() => {
  const p = plans.value;
  if (!p || p.avalanche.months === null) return null;
  return p.avalanche.totalInterest <= p.snowball.totalInterest ? 'avalanche' : 'snowball';
});

const headline = computed(() => {
  const p = plans.value;
  if (!p) return 'Add a rate to plan your payoff';
  if (p.avalanche.months === null) return "At these payments, the debt doesn't get paid off";
  const saved = p.snowball.totalInterest - p.avalanche.totalInterest;
  if (saved < 1) return `Debt-free by ${monthLabel(monthFromNow(p.avalanche.months))} either way`;
  return `Avalanche saves ${money(saved)} in interest`;
});

const subline = computed(() => {
  const owed = ready.value.reduce((total, row) => total + row.owed, 0);
  const left = missing.value.length;
  const note =
    left > 0 ? ` ${left === 1 ? '1 debt is' : `${left} debts are`} left out until it has a rate.` : '';
  return `${money(owed)} owed, paying the minimums plus ${money(settings.value.extraPayment)} a month.${note}`;
});

/** The month `months` payments from now: the first payment is next month. */
function monthFromNow(months: number) {
  const now = new Date();
  return monthKey(new Date(now.getFullYear(), now.getMonth() + months, 15));
}

function finish(months: number | null) {
  return months === null ? 'Never' : `Debt-free ${monthLabel(monthFromNow(months))}`;
}

function nameOf(id: string) {
  return rows.value.find(row => row.account.id === id)?.account.name ?? '';
}

function toNumber(value: string) {
  const number = parseFloat(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function setExtra(value: string) {
  save({ extraPayment: toNumber(value) ?? 0 });
}

function setTerms(accountId: string, field: keyof DebtTerms, value: string) {
  const current = settings.value.debts[accountId] ?? { rate: null, minimumPayment: null };
  save({ debts: { ...settings.value.debts, [accountId]: { ...current, [field]: toNumber(value) } } });
}

const graphData = computed<ChartData>(() => {
  const avalanche = plans.value?.avalanche.owed ?? [];
  const snowball = plans.value?.snowball.owed ?? [];
  const length = Math.min(Math.max(avalanche.length, snowball.length), 360);
  const start = ready.value.reduce((total, row) => total + row.owed, 0);
  const labels = Array.from({ length: length + 1 }, (_, i) => monthLabel(monthFromNow(i)));
  const line = (owed: number[]) => [start, ...Array.from({ length }, (_, i) => owed[i] ?? 0)];
  return {
    labels,
    datasets: [
      {
        label: 'Avalanche',
        data: line(avalanche),
        borderColor: GREEN,
        backgroundColor: GREEN,
        pointRadius: 0,
      },
      {
        label: 'Snowball',
        data: line(snowball),
        borderColor: BLUE,
        backgroundColor: BLUE,
        pointRadius: 0,
        borderDash: [6, 4],
      },
    ],
  };
});

const graphOptions = computed<ChartOptions>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  // tabs swap charts in and out; drawing straight away keeps a late animation from leaving one blank
  animation: false,
  interaction: { mode: 'index', intersect: false },
  scales: {
    x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } },
    y: { beginAtZero: true, ticks: { callback: value => axisMoney(Number(value)) } },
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
