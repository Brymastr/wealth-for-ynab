<template>
  <Card class="overflow-x-auto">
    <p class="px-1 pb-3 text-lg font-semibold text-white">By year</p>
    <table class="w-full text-left whitespace-nowrap tabular-nums">
      <thead>
        <tr class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
          <th class="font-medium px-2 py-2">Year</th>
          <th class="font-medium px-2 py-2 text-right">Regular pay</th>
          <th class="font-medium px-2 py-2 text-right">Bonus</th>
          <th class="font-medium px-2 py-2 text-right">Extra</th>
          <th class="font-medium px-2 py-2 text-right">Total</th>
          <th class="font-medium px-2 py-2 text-right">Paycheques</th>
          <th class="font-medium px-2 py-2 text-right">Avg regular paycheque</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) of rows" :key="row.year" :class="{ 'bg-white/[0.03]': index % 2 === 1 }">
          <td class="px-2 py-2">{{ row.year }}</td>
          <td class="px-2 py-2 text-right">{{ money(row.regular) }}</td>
          <td class="px-2 py-2 text-right">{{ money(row.bonus) }}</td>
          <td class="px-2 py-2 text-right">{{ money(row.extra) }}</td>
          <td class="px-2 py-2 text-right">{{ money(row.total) }}</td>
          <td class="px-2 py-2 text-right">{{ row.paycheques }}</td>
          <td class="px-2 py-2 text-right">
            {{ row.averageRegular === null ? '–' : money(row.averageRegular) }}
          </td>
        </tr>
        <tr class="border-t border-white/10 font-semibold text-white">
          <td class="px-2 py-2">All years</td>
          <td class="px-2 py-2 text-right">{{ money(totals.regular) }}</td>
          <td class="px-2 py-2 text-right">{{ money(totals.bonus) }}</td>
          <td class="px-2 py-2 text-right">{{ money(totals.extra) }}</td>
          <td class="px-2 py-2 text-right">{{ money(totals.total) }}</td>
          <td class="px-2 py-2 text-right">{{ totals.paycheques }}</td>
          <td class="px-2 py-2 text-right"></td>
        </tr>
      </tbody>
    </table>
    <p class="px-2 pt-4 text-sm leading-relaxed text-slate-500">
      Regular pay includes paycheques whose YNAB memo says ESPP or RSU. The average leaves those out. A memo
      that says Bonus counts as a bonus. Untagged deposits that didn't land on an expected payday count as
      extra.
    </p>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Card from '@/components/General/Card.vue';
import { formatCurrencyCents } from '@/services/helper';
import type { IncomeYear } from '@/types';

const props = defineProps<{
  years: IncomeYear[];
}>();

// newest year first, like a statement
const rows = computed(() => [...props.years].reverse());

const totals = computed(() =>
  props.years.reduce(
    (a, y) => ({
      regular: a.regular + y.regular,
      bonus: a.bonus + y.bonus,
      extra: a.extra + y.extra,
      total: a.total + y.total,
      paycheques: a.paycheques + y.paycheques,
    }),
    { regular: 0, bonus: 0, extra: 0, total: 0, paycheques: 0 },
  ),
);

const money = (value: number) => formatCurrencyCents(value);
</script>
