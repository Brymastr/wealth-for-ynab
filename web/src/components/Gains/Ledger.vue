<template>
  <Card class="overflow-x-auto" data-testid="gains-ledger">
    <div class="flex flex-wrap items-center justify-between gap-2 px-1 pb-3">
      <p class="text-lg font-semibold text-white">{{ holding.security }}</p>
      <button
        type="button"
        class="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-300 ring-1 ring-white/15 transition hover:bg-white/5 hover:text-white"
        @click="emit('add', holding.security)"
      >
        Add trade
      </button>
    </div>
    <table class="w-full text-left text-sm whitespace-nowrap tabular-nums">
      <thead>
        <tr class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
          <th class="font-medium px-1.5 py-2 sm:px-2">Date</th>
          <th class="font-medium px-1.5 py-2 sm:px-2">Type</th>
          <th class="hidden font-medium px-2 py-2 text-right sm:table-cell">Shares</th>
          <th class="hidden font-medium px-2 py-2 text-right md:table-cell">Price</th>
          <th class="hidden font-medium px-2 py-2 text-right sm:table-cell">Amount (CAD)</th>
          <th class="font-medium px-1.5 py-2 sm:px-2 text-right">Gain</th>
          <th class="hidden font-medium px-2 py-2 text-right lg:table-cell">Balance</th>
          <th class="hidden font-medium px-2 py-2 text-right lg:table-cell">ACB</th>
          <th class="font-medium px-1.5 py-2 sm:px-2 text-right">ACB/share</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, index) of rowsNewestFirst"
          :key="row.tx.id"
          class="cursor-pointer transition hover:bg-white/5"
          :class="{ 'bg-white/[0.03]': index % 2 === 1 }"
          :title="row.tx.memo"
          @click="emit('edit', row.tx)"
        >
          <td class="px-1.5 py-2 sm:px-2">{{ row.tx.date }}</td>
          <td class="px-1.5 py-2 sm:px-2">
            <span :class="typeTone[row.tx.type]">{{ typeLabel(row.tx) }}</span>
            <span
              v-if="row.deniedLoss"
              class="ml-1.5 rounded-full bg-amber-400/15 px-1.5 py-0.5 text-xs text-amber-200"
              :title="`Superficial loss: ${cents(row.deniedLoss)} of a ${cents(row.lossBeforeDenial ?? 0)} loss denied and added to ACB${row.provisional ? '. Provisional until 30 days after the sale.' : ''}`"
              >SL{{ row.provisional ? '?' : '' }}</span
            >
            <span
              v-if="row.problem"
              class="ml-1.5 rounded-full bg-rose-400/15 px-1.5 py-0.5 text-xs text-rose-200"
              :title="problemText[row.problem]"
              >!</span
            >
          </td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right sm:table-cell">
            {{ row.tx.type === 'roc' ? '–' : shares(row.tx.shares) }}
          </td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right md:table-cell">{{ price(row) }}</td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right sm:table-cell">
            {{ row.tx.type === 'split' ? '–' : cents(row.amount) }}
          </td>
          <td
            class="px-1.5 py-2 sm:px-2 text-right"
            :class="row.gain !== null && row.gain < 0 ? 'text-rose-300' : 'text-white'"
          >
            {{ row.gain === null ? '–' : cents(row.gain) }}
          </td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right lg:table-cell">{{ shares(row.shareBalance) }}</td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right lg:table-cell">{{ cents(row.acb) }}</td>
          <td class="px-1.5 py-2 sm:px-2 text-right">
            {{ row.shareBalance ? cents(row.acbPerShare) : '–' }}
          </td>
        </tr>
      </tbody>
    </table>
    <p class="px-2 pt-4 text-sm leading-relaxed text-slate-500">
      Tap a row to change it. SL marks a sale whose loss the superficial loss rule denies, because shares were
      bought within 30 days and some are still held 30 days after; the denied part moves into ACB.
    </p>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Card from '@/components/General/Card.vue';
import { formatCurrencyCents } from '@/services/helper';
import type { AcbHolding, AcbRow, AcbTransaction, AcbTxType } from '@/services/acb';

const props = defineProps<{ holding: AcbHolding }>();
const emit = defineEmits<{ edit: [tx: AcbTransaction]; add: [security: string] }>();

const rowsNewestFirst = computed(() => [...props.holding.rows].reverse());

const typeTone: Record<AcbTxType, string> = {
  buy: 'text-emerald-300',
  sell: 'text-sky-300',
  roc: 'text-violet-300',
  split: 'text-slate-300',
};
const originLabel = { rsu: 'RSU', espp: 'ESPP', transfer: 'Transfer' } as const;
function typeLabel(tx: AcbTransaction) {
  if (tx.type === 'buy') return tx.origin ? `Buy · ${originLabel[tx.origin]}` : 'Buy';
  if (tx.type === 'sell') return 'Sell';
  if (tx.type === 'roc') return 'Return of capital';
  return `Split ${tx.shares}:1`;
}
const problemText = {
  'missing-rate': 'No exchange rate for this day. Type one in, or check back once the rates load.',
  oversold: 'This sale is for more shares than were held. A buy or transfer is probably missing.',
};

const shareFormat = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 4 });
const shares = (value: number) => shareFormat.format(value);
const cents = (value: number) => formatCurrencyCents(value);
function price(row: AcbRow) {
  if (row.tx.type === 'split' || row.tx.type === 'roc') return '–';
  const value = row.tx.price.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  return row.tx.currency === 'USD' ? `US$${value}` : `$${value}`;
}
</script>
