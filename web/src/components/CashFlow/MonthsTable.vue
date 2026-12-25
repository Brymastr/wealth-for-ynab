<template>
  <Card class="overflow-x-auto" data-testid="cash-flow-months">
    <p class="px-1 pb-1 text-lg font-semibold text-white">What the forecast learned from</p>
    <p class="px-1 pb-3 text-sm text-slate-400">
      Whole months in your budget accounts, one-offs left out. Transfers between budget accounts don't count;
      transfers to tracking accounts, like a TFSA or brokerage, count as saved.
    </p>
    <!-- phones -->
    <ul class="divide-y divide-white/5 sm:hidden">
      <li
        v-for="row of shown"
        :key="row.month"
        class="flex items-start justify-between gap-3 px-1 py-2 text-sm"
      >
        <div class="min-w-0">
          <p class="text-slate-200">{{ monthName(row.month) }}</p>
          <p class="truncate text-slate-500">
            {{ money(row.income) }} in · {{ money(-row.spending) }} spent · {{ money(-row.saving) }} saved
          </p>
        </div>
        <p class="shrink-0 tabular-nums" :class="row.net < 0 ? 'text-rose-300' : 'text-emerald-300'">
          {{ signed(row.net) }}
        </p>
      </li>
    </ul>
    <table class="hidden w-full text-left whitespace-nowrap tabular-nums sm:table">
      <thead>
        <tr class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
          <th class="font-medium px-2 py-2">Month</th>
          <th class="font-medium px-2 py-2 text-right">Money in</th>
          <th class="font-medium px-2 py-2 text-right">Spent</th>
          <th class="font-medium px-2 py-2 text-right">Saved</th>
          <th class="font-medium px-2 py-2 text-right">Net</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) of shown" :key="row.month" :class="{ 'bg-white/[0.03]': index % 2 === 1 }">
          <td class="px-2 py-2">{{ monthName(row.month) }}</td>
          <td class="px-2 py-2 text-right">{{ money(row.income) }}</td>
          <td class="px-2 py-2 text-right">{{ money(-row.spending) }}</td>
          <td class="px-2 py-2 text-right">{{ money(-row.saving) }}</td>
          <td class="px-2 py-2 text-right" :class="row.net < 0 ? 'text-rose-300' : 'text-emerald-300'">
            {{ signed(row.net) }}
          </td>
        </tr>
      </tbody>
    </table>
    <div v-if="newestFirst.length > limit" class="px-2 pt-4 text-sm">
      <button
        type="button"
        class="font-medium text-blue-300 underline hover:text-blue-200"
        @click="showAll = !showAll"
      >
        {{ showAll ? 'Show fewer' : `Show all ${newestFirst.length}` }}
      </button>
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { format } from 'date-fns';
import Card from '@/components/General/Card.vue';
import { formatCurrency } from '@/services/helper';
import type { MonthTotals } from '@/services/cashFlow';

const props = defineProps<{ months: MonthTotals[] }>();

const limit = 6;
const showAll = ref(false);

const newestFirst = computed(() => [...props.months].reverse());
const shown = computed(() => (showAll.value ? newestFirst.value : newestFirst.value.slice(0, limit)));

const money = (value: number) => formatCurrency(value, true);
const signed = (value: number) => `${value > 0 ? '+' : ''}${money(value)}`;
const monthName = (month: string) => format(new Date(`${month}-15T12:00:00`), 'MMMM yyyy');
</script>
