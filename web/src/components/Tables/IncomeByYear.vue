<template>
  <Card class="overflow-x-auto">
    <p class="text-2xl px-1 pb-2">By year</p>
    <table class="w-full text-left text-lg whitespace-nowrap">
      <thead>
        <tr class="border-b border-gray-400">
          <th class="font-normal px-2 py-1">Year</th>
          <th class="font-normal px-2 py-1 text-right">Regular pay</th>
          <th class="font-normal px-2 py-1 text-right">Bonus</th>
          <th class="font-normal px-2 py-1 text-right">Extra</th>
          <th class="font-normal px-2 py-1 text-right">Total</th>
          <th class="font-normal px-2 py-1 text-right">Paycheques</th>
          <th class="font-normal px-2 py-1 text-right">Avg regular paycheque</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) of rows" :key="row.year" :class="{ 'bg-gray-300': index % 2 === 1 }">
          <td class="px-2 py-1">{{ row.year }}</td>
          <td class="px-2 py-1 text-right">{{ money(row.regular) }}</td>
          <td class="px-2 py-1 text-right">{{ money(row.bonus) }}</td>
          <td class="px-2 py-1 text-right">{{ money(row.extra) }}</td>
          <td class="px-2 py-1 text-right">{{ money(row.total) }}</td>
          <td class="px-2 py-1 text-right">{{ row.paycheques }}</td>
          <td class="px-2 py-1 text-right">
            {{ row.averageRegular === null ? '–' : money(row.averageRegular) }}
          </td>
        </tr>
        <tr class="border-t border-gray-400 font-normal">
          <td class="px-2 py-1">All years</td>
          <td class="px-2 py-1 text-right">{{ money(totals.regular) }}</td>
          <td class="px-2 py-1 text-right">{{ money(totals.bonus) }}</td>
          <td class="px-2 py-1 text-right">{{ money(totals.extra) }}</td>
          <td class="px-2 py-1 text-right">{{ money(totals.total) }}</td>
          <td class="px-2 py-1 text-right">{{ totals.paycheques }}</td>
          <td class="px-2 py-1 text-right"></td>
        </tr>
      </tbody>
    </table>
    <p class="text-base text-gray-600 px-2 pt-3">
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
