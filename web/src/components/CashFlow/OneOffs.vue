<template>
  <Card data-testid="cash-flow-one-offs">
    <p class="px-1 pb-1 text-lg font-semibold text-white">One-offs</p>
    <p class="px-1 pb-3 text-sm text-slate-400">
      Single transactions of {{ money(props.forecast.oneOffThreshold) }} or more, such as buying a car or
      moving savings, would swing the forecast for months. They're left out unless you tick them.
    </p>
    <p v-if="props.forecast.oneOffs.length === 0" class="px-1 text-slate-400">
      None in the months the forecast uses.
    </p>
    <ul v-else class="divide-y divide-white/5">
      <li v-for="item of newestFirst" :key="item.id">
        <label class="flex cursor-pointer items-center gap-3 px-1 py-2 text-sm">
          <input
            type="checkbox"
            class="size-4 shrink-0 accent-blue-400"
            :checked="item.included"
            :aria-label="`Include ${item.payeeName ?? 'this transaction'} in the forecast`"
            @change="toggleOneOff(item.id)"
          />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-slate-200">{{ item.payeeName ?? 'No payee' }}</span>
            <span class="block truncate text-slate-500">{{ day(item.date) }} · {{ item.accountName }}</span>
          </span>
          <span
            class="shrink-0 tabular-nums"
            :class="item.amount > 0 ? 'text-emerald-300' : 'text-slate-200'"
          >
            {{ item.amount > 0 ? '+' : '' }}{{ cents(item.amount) }}
          </span>
        </label>
      </li>
    </ul>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { format } from 'date-fns';
import Card from '@/components/General/Card.vue';
import useCashFlow from '@/composables/cashFlow';
import { formatCurrency, formatCurrencyCents } from '@/services/helper';
import type { CashFlowForecast } from '@/services/cashFlow';

const props = defineProps<{ forecast: CashFlowForecast }>();

const { toggleOneOff } = useCashFlow();

const money = (value: number) => formatCurrency(value, true);
const cents = (value: number) => formatCurrencyCents(value);
const day = (date: string) => format(new Date(`${date}T12:00:00`), 'MMM d, yyyy');

const newestFirst = computed(() => [...props.forecast.oneOffs].reverse());
</script>
