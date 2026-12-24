<template>
  <section class="grid grid-cols-2 xl:grid-cols-5 gap-5 xl:container py-5 mx-3 xl:mx-auto">
    <!-- headline numbers -->
    <Kpi label="All-time total" :value="short(summary.allTime)" :detail="`Since ${firstDate}`" />
    <Kpi :label="`${currentYear} so far`" :value="short(summary.thisYear)" />
    <Kpi
      label="Latest paycheque"
      :value="summary.latest ? cents(summary.latest.amount) : '–'"
      :detail="latestDetail"
    />
    <Kpi
      :label="`Avg paycheque ${currentYear}`"
      :value="summary.averageRegularThisYear === null ? '–' : cents(summary.averageRegularThisYear)"
      :detail="`Untagged paycheques from ${props.primaryName}`"
    />
    <Kpi
      class="col-span-2 xl:col-span-1"
      :label="comparisonLabel"
      :value="comparisonValue"
      :detail="comparisonDetail"
    />

    <!-- charts -->
    <IncomeByYearGraph class="col-span-2 xl:col-span-2" :years="summary.years" />
    <RegularPayGraph class="col-span-2 xl:col-span-3" :paycheques="summary.regularPay" />

    <!-- table -->
    <IncomeByYearTable class="col-span-2 xl:col-span-5" :years="summary.years" />
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { format } from 'date-fns';
import Kpi from '@/components/Income/Kpi.vue';
import IncomeByYearGraph from '@/components/Graphs/IncomeByYear.vue';
import RegularPayGraph from '@/components/Graphs/RegularPay.vue';
import IncomeByYearTable from '@/components/Tables/IncomeByYear.vue';
import { formatCurrency, formatCurrencyCents } from '@/services/helper';
import type { IncomeSummary } from '@/types';

const props = defineProps<{
  summary: IncomeSummary;
  primaryName: string;
}>();

const currentYear = new Date().getFullYear();

const short = (value: number) => formatCurrency(value, true);
const cents = (value: number) => formatCurrencyCents(value);
const day = (date: string) => format(new Date(`${date}T12:00:00`), 'MMM d, yyyy');

const firstDate = computed(() => {
  const first = props.summary.regularPay[0];
  return first ? day(first.date) : '–';
});

const latestDetail = computed(() => {
  const latest = props.summary.latest;
  if (!latest) return '';
  const tag = latest.kind === 'espp' ? ' · ESPP' : latest.kind === 'rsu' ? ' · RSU' : '';
  return `${day(latest.date)}${tag}`;
});

/** This year's average paycheque against the first year with paycheques. */
const comparison = computed(() => {
  const first = props.summary.firstYear;
  const now = props.summary.averageRegularThisYear;
  if (!first || first.year === currentYear || first.averageRegular === null || now === null) return null;
  return {
    year: first.year,
    change: (now - first.averageRegular) / first.averageRegular,
    from: first.averageRegular,
  };
});

const comparisonLabel = computed(() =>
  comparison.value ? `Avg paycheque vs ${comparison.value.year}` : 'Avg paycheque change',
);

const comparisonValue = computed(() => {
  if (!comparison.value) return '–';
  const percent = Math.round(comparison.value.change * 100);
  return `${percent >= 0 ? '+' : ''}${percent}%`;
});

const comparisonDetail = computed(() =>
  comparison.value
    ? `${comparison.value.year} average was ${cents(comparison.value.from)}`
    : 'Needs a second year',
);
</script>
