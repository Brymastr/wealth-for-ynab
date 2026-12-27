<template>
  <div v-if="isBudgetSelected">
    <HeaderFix />

    <section
      v-if="!incomeLoaded && failed"
      class="xl:container mx-3 xl:mx-auto py-10 text-lg text-slate-400"
      data-testid="tax-failed"
    >
      Couldn't load income from YNAB.
      <button type="button" class="font-medium text-blue-300 underline hover:text-blue-200" @click="start">
        Try again
      </button>
    </section>
    <Spinner v-else-if="!incomeLoaded">Loading YNAB Data...</Spinner>

    <template v-else>
      <TaxUtilityBar />

      <section
        class="grid grid-cols-2 xl:grid-cols-4 gap-5 xl:container py-5 mx-3 xl:mx-auto"
        data-testid="tax"
      >
        <p
          class="col-span-2 xl:col-span-4 rounded-lg bg-blue-400/10 px-3 py-2 text-sm text-blue-100 ring-1 ring-blue-400/30"
        >
          An estimate to plan with, not your return. It works out federal and provincial tax from the figures
          below, in your browser. Your notice of assessment from CRA is what counts.
        </p>

        <template v-if="result && knownProvince">
          <Kpi
            label="Estimated income tax"
            :value="money(result.estimate.tax)"
            :detail="`${percent(result.estimate.averageRate)} of your income`"
            data-testid="tax-kpi-total"
          />
          <Kpi
            label="Rate on your next dollar"
            :value="percent(result.estimate.marginalRate)"
            detail="Federal and provincial brackets together"
          />
          <Kpi
            label="RRSP and FHSA save you"
            :value="money(result.deductionSaving)"
            :detail="deductionDetail"
            data-testid="tax-kpi-saving"
          />
          <Kpi
            v-if="result.balance !== null"
            :label="result.balance >= 0 ? 'Estimated refund' : 'Estimated balance owing'"
            :value="money(Math.abs(result.balance))"
            detail="Tax taken off, less the estimate"
            data-testid="tax-kpi-balance"
          />
          <Kpi
            v-else
            label="Tax on capital gains"
            :value="money(result.gainsTax)"
            :detail="gainsDetail"
            data-testid="tax-kpi-gains"
          />
        </template>

        <Inputs class="col-span-2 xl:col-span-2 xl:self-start" />

        <Breakdown
          v-if="result && knownProvince"
          class="col-span-2 xl:col-span-2 xl:self-start"
          :estimate="result.estimate"
          :province="knownProvince"
          :year="year"
          :rulesYear="rulesYear"
        />
        <Card
          v-else
          class="col-span-2 xl:col-span-2 xl:self-start text-slate-400"
          data-testid="tax-unsupported"
        >
          <template v-if="province === 'QC'">
            <p class="text-lg font-semibold text-white">Quebec isn't covered yet</p>
            <p class="mt-2">
              Quebec runs its own provincial return through Revenu Québec, with its own rates and credits, so
              this page can't estimate it. Everywhere else in Canada works.
            </p>
          </template>
          <template v-else>
            <p class="text-lg font-semibold text-white">Pick your province to start</p>
            <p class="mt-2">Tax depends on where you lived on December 31 of the tax year.</p>
          </template>
        </Card>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import useBackend from '@/composables/backend';
import useTax from '@/composables/tax';
import { formatCurrency } from '@/services/helper';
import type { Province } from '@/services/tax';
import Card from '@/components/General/Card.vue';
import Spinner from '@/components/General/Spinner.vue';
import HeaderFix from '@/components/General/HeaderFix.vue';
import Kpi from '@/components/Income/Kpi.vue';
import TaxUtilityBar from '@/components/Tax/UtilityBar.vue';
import Inputs from '@/components/Tax/Inputs.vue';
import Breakdown from '@/components/Tax/Breakdown.vue';

const { activeBackend } = useBackend();
const isBudgetSelected = activeBackend.value.isThereASelectedBudget;

const { result, province, year, rulesYear, rrsp, fhsa, gains, incomeLoaded, load } = useTax();

const knownProvince = computed(() =>
  province.value && province.value !== 'QC' ? (province.value as Province) : null,
);

const money = (value: number) => formatCurrency(value, true);
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

const deductionDetail = computed(() => {
  const total = rrsp.value.amount + fhsa.value.amount;
  return total > 0 ? `On ${money(total)} of deductions` : 'No RRSP or FHSA deduction entered';
});

const gainsDetail = computed(() => {
  const gain = gains.value?.gain ?? 0;
  if (gain < 0) return `A ${money(-gain)} net loss carries forward`;
  return gain > 0 ? `Half of the ${money(gain)} gain is taxed` : 'No sales this year';
});

const failed = ref(false);

async function start() {
  failed.value = false;
  await load();
  failed.value = !incomeLoaded.value;
}

// load the first time this plan is opened here, and again when the plan changes
watch(
  () => [activeBackend.value.selectedBudgetId.value, incomeLoaded.value] as const,
  ([budgetId, isLoaded]) => {
    if (budgetId && !isLoaded) start();
  },
  { immediate: true },
);
</script>
