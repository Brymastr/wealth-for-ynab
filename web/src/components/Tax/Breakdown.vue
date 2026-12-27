<template>
  <Card class="flex flex-col gap-4" data-testid="tax-breakdown">
    <div>
      <p class="text-lg font-semibold text-white">How the {{ year }} estimate adds up</p>
      <p class="text-sm text-slate-500">
        {{ provinceName }}, on {{ rulesYear }} rates and amounts{{
          year !== rulesYear ? ` (${year} had its own)` : ''
        }}.
      </p>
    </div>

    <dl class="flex flex-col divide-y divide-white/10 text-sm">
      <div v-for="row of rows" :key="row.label" class="row" :class="{ total: row.total }">
        <dt>
          {{ row.label }}
          <span v-if="row.detail" class="block text-xs text-slate-500">{{ row.detail }}</span>
        </dt>
        <dd class="tabular-nums" :data-testid="row.testid">{{ row.value }}</dd>
      </div>
    </dl>

    <p class="text-xs text-slate-500">
      Not counted: CPP and EI themselves ({{ money(estimate.cpp + estimate.ei) }} off your pay), the Ontario
      and BC low-income reductions, dividends, and credits other than the basic personal amount, CPP, EI and
      the Canada employment amount.
    </p>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Card from '@/components/General/Card.vue';
import { formatCurrency } from '@/services/helper';
import { PROVINCES, type Province } from '@/services/tax';
import type { TaxEstimate } from '@/services/taxEstimate';

const props = defineProps<{ estimate: TaxEstimate; province: Province; year: number; rulesYear: number }>();

const money = (value: number) => formatCurrency(value, true);
const minus = (value: number) => (value > 0 ? `−${money(value)}` : money(0));

const provinceName = computed(() => PROVINCES[props.province].name);

const rows = computed(() => {
  const e = props.estimate;
  const list: { label: string; value: string; detail?: string; total?: boolean; testid?: string }[] = [
    {
      label: 'Total income',
      value: money(e.totalIncome),
      detail:
        e.taxableGain > 0
          ? `Includes ${money(e.taxableGain)} of taxable capital gains (half the gain)`
          : undefined,
    },
    {
      label: 'Deductions',
      value: minus(e.deductions),
      detail: `RRSP, FHSA and ${money(e.cppDeduction)} of enhanced CPP`,
    },
    { label: 'Taxable income', value: money(e.taxableIncome), total: true, testid: 'tax-taxable-income' },
    {
      label: 'Federal tax',
      value: money(e.federal.tax),
      detail: `${money(e.federal.bracketTax)} on the brackets, less ${money(e.federal.credits)} in credits`,
      testid: 'tax-federal',
    },
    {
      label: `${provinceName.value} tax`,
      value: money(e.provincial.tax - e.provincial.surtax - e.provincial.healthPremium),
      detail: `${money(e.provincial.bracketTax)} on the brackets, less ${money(e.provincial.credits)} in credits`,
      testid: 'tax-provincial',
    },
  ];
  if (props.province === 'ON') {
    list.push({ label: 'Ontario surtax', value: money(e.provincial.surtax) });
    list.push({ label: 'Ontario Health Premium', value: money(e.provincial.healthPremium) });
  }
  list.push({ label: 'Estimated income tax', value: money(e.tax), total: true, testid: 'tax-total' });
  return list;
});
</script>

<style scoped>
@reference '../../assets/styles/index.css';

.row {
  @apply flex items-start justify-between gap-4 py-2 text-slate-300;
}

.row dd {
  @apply whitespace-nowrap text-white;
}

.row.total {
  @apply font-semibold text-white;
}
</style>
