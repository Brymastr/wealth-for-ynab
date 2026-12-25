<template>
  <Card class="overflow-x-auto" data-testid="room-movements">
    <p class="px-1 pb-3 text-lg font-semibold text-white">What counted</p>
    <p v-if="counted.length === 0" class="px-1 text-slate-400">No contributions or withdrawals found yet.</p>
    <!-- phones: one line pair per movement -->
    <ul v-if="counted.length > 0" class="divide-y divide-white/5 sm:hidden">
      <li v-for="row of shown" :key="row.id" class="flex items-start justify-between gap-3 px-1 py-2 text-sm">
        <div class="min-w-0">
          <p class="truncate text-slate-200">{{ row.accountName }}</p>
          <p class="truncate text-slate-500">{{ day(row.date) }}{{ row.memo ? ` · ${row.memo}` : '' }}</p>
        </div>
        <div class="shrink-0 text-right tabular-nums">
          <p class="text-slate-200">{{ money(Math.abs(row.amount)) }}</p>
          <p :class="row.kind === 'contribution' ? 'text-blue-300' : 'text-amber-300'">
            {{ row.kind === 'contribution' ? 'Contribution' : 'Withdrawal' }}{{ forYear(row) }}
          </p>
        </div>
      </li>
    </ul>
    <table v-if="counted.length > 0" class="hidden w-full text-left whitespace-nowrap tabular-nums sm:table">
      <thead>
        <tr class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
          <th class="font-medium px-2 py-2">Date</th>
          <th class="font-medium px-2 py-2">Account</th>
          <th class="font-medium px-2 py-2">Counts as</th>
          <th class="font-medium px-2 py-2 text-right">Amount</th>
          <th class="font-medium px-2 py-2">Memo</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) of shown" :key="row.id" :class="{ 'bg-white/[0.03]': index % 2 === 1 }">
          <td class="px-2 py-2">{{ day(row.date) }}</td>
          <td class="px-2 py-2">{{ row.accountName }}</td>
          <td class="px-2 py-2">
            <span :class="row.kind === 'contribution' ? 'text-blue-300' : 'text-amber-300'">
              {{ row.kind === 'contribution' ? 'Contribution' : 'Withdrawal' }}
            </span>
            <span class="text-slate-500">{{ forYear(row) }}</span>
          </td>
          <td class="px-2 py-2 text-right">{{ money(Math.abs(row.amount)) }}</td>
          <td class="max-w-64 truncate px-2 py-2 text-slate-500">{{ row.memo ?? '' }}</td>
        </tr>
      </tbody>
    </table>
    <div class="flex flex-wrap items-center justify-between gap-2 px-2 pt-4 text-sm text-slate-500">
      <p>
        {{ notCounted }} other {{ notCounted === 1 ? 'movement doesn’t' : 'movements don’t' }} count:
        interest, gains, fees and moves between accounts of the same type.
      </p>
      <button
        v-if="counted.length > limit"
        type="button"
        class="font-medium text-blue-300 underline hover:text-blue-200"
        @click="showAll = !showAll"
      >
        {{ showAll ? 'Show fewer' : `Show all ${counted.length}` }}
      </button>
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { format } from 'date-fns';
import Card from '@/components/General/Card.vue';
import useRoom from '@/composables/room';
import { formatCurrencyCents } from '@/services/helper';
import type { RoomMovement } from '@/types';

const { movements } = useRoom();

const limit = 10;
const showAll = ref(false);

// newest first
const counted = computed(() =>
  movements.value.filter(({ kind }) => kind === 'contribution' || kind === 'withdrawal').reverse(),
);
const shown = computed(() => (showAll.value ? counted.value : counted.value.slice(0, limit)));
const notCounted = computed(() => movements.value.length - counted.value.length);

const money = (value: number) => formatCurrencyCents(value);
const day = (date: string) => format(new Date(`${date}T12:00:00`), 'MMM d, yyyy');
const year = (date: string) => Number(date.substring(0, 4));
/** An RRSP contribution in January or February says which year it counts toward. */
const forYear = (row: RoomMovement) =>
  row.roomType === 'rrsp' && row.roomYear !== year(row.date) ? ` for ${row.roomYear}` : '';
</script>
