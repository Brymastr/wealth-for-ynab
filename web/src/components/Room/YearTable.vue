<template>
  <Card class="overflow-x-auto" data-testid="room-years">
    <p class="px-1 pb-3 text-lg font-semibold text-white">By year</p>
    <table class="w-full text-left text-sm whitespace-nowrap tabular-nums sm:text-base">
      <thead>
        <tr class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
          <th class="font-medium px-1.5 py-2 sm:px-2">Account</th>
          <th class="font-medium px-1.5 py-2 sm:px-2">Year</th>
          <th class="font-medium px-1.5 py-2 sm:px-2 text-right">Room</th>
          <th class="font-medium px-1.5 py-2 sm:px-2 text-right">Contributed</th>
          <th class="hidden font-medium px-2 py-2 text-right sm:table-cell">Withdrawn</th>
          <th class="font-medium px-1.5 py-2 sm:px-2 text-right">Left</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, index) of rows"
          :key="`${row.type}-${row.year}`"
          :class="{ 'bg-white/[0.03]': index % 2 === 1 }"
        >
          <td class="px-1.5 py-2 sm:px-2">{{ roomTypeLabel[row.type] }}</td>
          <td class="px-1.5 py-2 sm:px-2">{{ row.year }}</td>
          <td class="px-1.5 py-2 sm:px-2 text-right">{{ money(row.available) }}</td>
          <td class="px-1.5 py-2 sm:px-2 text-right">{{ money(row.contributions) }}</td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right sm:table-cell">
            {{ row.withdrawals ? money(row.withdrawals) : '–' }}
          </td>
          <td
            class="px-1.5 py-2 sm:px-2 text-right"
            :class="row.remaining < 0 ? 'text-rose-300' : 'text-white'"
          >
            {{ money(row.remaining) }}
          </td>
        </tr>
      </tbody>
    </table>
    <p class="px-2 pt-4 text-sm leading-relaxed text-slate-500">
      RRSP years are deduction years: a contribution in January or February counts toward the year before.
      TFSA withdrawals come back as room the next January. RRSP and FHSA withdrawals don't give room back.
    </p>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Card from '@/components/General/Card.vue';
import useRoom from '@/composables/room';
import { ROOM_TYPES, roomTypeLabel } from '@/services/room';
import { formatCurrency } from '@/services/helper';

const { summaries } = useRoom();

// newest year first, TFSA then RRSP then FHSA within a year
const rows = computed(() =>
  ROOM_TYPES.flatMap(type => (summaries.value[type]?.years ?? []).map(year => ({ ...year, type }))).sort(
    (a, b) => b.year - a.year || ROOM_TYPES.indexOf(a.type) - ROOM_TYPES.indexOf(b.type),
  ),
);

const money = (value: number) => formatCurrency(value, true);
</script>
