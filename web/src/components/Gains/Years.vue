<template>
  <Card class="overflow-x-auto" data-testid="gains-years">
    <p class="px-1 pb-3 text-lg font-semibold text-white">Capital gains by year</p>
    <table class="w-full text-left text-sm whitespace-nowrap tabular-nums sm:text-base">
      <thead>
        <tr class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
          <th class="font-medium px-1.5 py-2 sm:px-2">Year</th>
          <th class="hidden font-medium px-2 py-2 text-right sm:table-cell">Proceeds</th>
          <th class="hidden font-medium px-2 py-2 text-right sm:table-cell">ACB</th>
          <th class="font-medium px-1.5 py-2 sm:px-2 text-right">Gain</th>
          <th class="font-medium px-1.5 py-2 sm:px-2 text-right">Taxable</th>
          <th class="hidden font-medium px-2 py-2 text-right md:table-cell">Denied loss</th>
          <th class="px-1.5 py-2 sm:px-2"><span class="sr-only">Download</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(year, index) of years" :key="year.year" :class="{ 'bg-white/[0.03]': index % 2 === 1 }">
          <td class="px-1.5 py-2 sm:px-2 text-white">{{ year.year }}</td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right sm:table-cell">{{ money(year.proceeds) }}</td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right sm:table-cell">{{ money(year.cost) }}</td>
          <td class="px-1.5 py-2 sm:px-2 text-right" :class="year.gain < 0 ? 'text-rose-300' : 'text-white'">
            {{ money(year.gain) }}
          </td>
          <td class="px-1.5 py-2 sm:px-2 text-right">{{ money(year.taxable) }}</td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right md:table-cell">
            {{ year.deniedLoss ? money(year.deniedLoss) : '–' }}
          </td>
          <td class="px-1.5 py-2 sm:px-2 text-right">
            <button
              type="button"
              class="rounded-md px-2 py-1 text-sm text-blue-300 hover:bg-white/5 hover:text-blue-200"
              :aria-label="`Download ${year.year} sales as CSV`"
              @click="download(year)"
            >
              CSV
            </button>
          </td>
        </tr>
        <tr v-if="years.length === 0">
          <td colspan="7" class="px-2 py-6 text-center text-slate-500">No sales yet.</td>
        </tr>
      </tbody>
    </table>
    <p class="px-2 pt-4 text-sm leading-relaxed text-slate-500">
      Years go by trade date. Taxable is half of a year's net gain; a net loss isn't taxable and can be
      carried back three years or forward. Check the totals against your broker's slips before you file.
    </p>
  </Card>
</template>

<script setup lang="ts">
import Card from '@/components/General/Card.vue';
import useAcb from '@/composables/acb';
import { formatCurrency } from '@/services/helper';
import { yearCsv, type AcbYear } from '@/services/acb';
import { downloadText } from '@/services/download';

const { years } = useAcb();
const money = (value: number) => formatCurrency(value, true);

function download(year: AcbYear) {
  downloadText(`capital-gains-${year.year}.csv`, yearCsv(year));
}
</script>
