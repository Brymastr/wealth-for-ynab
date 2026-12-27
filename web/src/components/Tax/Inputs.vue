<template>
  <Card class="flex flex-col gap-4" data-testid="tax-inputs">
    <div>
      <p class="text-lg font-semibold text-white">Your {{ year }} figures</p>
      <p class="text-sm text-slate-500">Change any of these to match your slips. Clear one to go back.</p>
    </div>

    <form class="flex flex-col gap-3 text-sm" @submit.prevent>
      <label class="field">
        <span>Province or territory on December 31</span>
        <select
          class="input"
          :value="province ?? ''"
          aria-label="Province or territory"
          data-testid="tax-province"
          @change="setProvince(($event.target as HTMLSelectElement).value as ProvinceChoice)"
        >
          <option value="" disabled>Pick one</option>
          <option v-for="option of provinceOptions" :key="option.code" :value="option.code">
            {{ option.name }}
          </option>
        </select>
        <span v-if="provinceIsGuess" class="hint">From the savings optimizer on Contribution Room.</span>
      </label>

      <label class="field">
        <span>Employment income before tax (T4 box 14)</span>
        <input
          class="input"
          inputmode="decimal"
          placeholder="$0"
          :value="display(employment.amount, employment.source)"
          aria-label="Employment income"
          data-testid="tax-employment"
          @change="setMoney('employment', $event)"
        />
        <span class="hint">{{ employmentHint }}</span>
      </label>

      <label class="field">
        <span>Other taxable income</span>
        <input
          class="input"
          inputmode="decimal"
          placeholder="$0"
          :value="display(other, other > 0 ? 'entered' : 'none')"
          aria-label="Other taxable income"
          @change="setMoney('other', $event)"
        />
        <span class="hint">Interest, self-employment or rental profit, RRSP withdrawals.</span>
      </label>

      <label class="field">
        <span>RRSP deduction</span>
        <input
          class="input"
          inputmode="decimal"
          placeholder="$0"
          :value="display(rrsp.amount, rrsp.source)"
          aria-label="RRSP deduction"
          data-testid="tax-rrsp"
          @change="setMoney('rrsp', $event)"
        />
        <span v-if="rrsp.source === 'ynab'" class="hint">
          Contributions in YNAB from March {{ year }} to February {{ year + 1 }}, up to the {{ year }} limit.
        </span>
      </label>

      <label class="field">
        <span>FHSA deduction</span>
        <input
          class="input"
          inputmode="decimal"
          placeholder="$0"
          :value="display(fhsa.amount, fhsa.source)"
          aria-label="FHSA deduction"
          data-testid="tax-fhsa"
          @change="setMoney('fhsa', $event)"
        />
        <span v-if="fhsa.source === 'ynab'" class="hint">Contributions in YNAB in {{ year }}.</span>
      </label>

      <label class="field">
        <span>Income tax already taken off (T4 box 22, and instalments)</span>
        <input
          class="input"
          inputmode="decimal"
          placeholder="Optional"
          :value="withheld === null ? '' : display(withheld, 'entered')"
          aria-label="Income tax already taken off"
          data-testid="tax-withheld"
          @change="setMoney('withheld', $event)"
        />
        <span class="hint">Add this to see a refund or balance owing.</span>
      </label>

      <div class="field">
        <span>Capital gains</span>
        <p class="text-white tabular-nums">
          <span data-testid="tax-gains">{{ gains ? money(gains.gain) : '$0' }}</span>
          <span class="ml-1 text-slate-500">net for {{ year }}</span>
        </p>
        <span class="hint">
          From your trades on
          <RouterLink :to="{ name: 'Capital Gains' }" class="text-blue-300 underline hover:text-blue-200"
            >Capital gains</RouterLink
          >.
        </span>
      </div>
    </form>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import Card from '@/components/General/Card.vue';
import useTax, { type FigureSource, type ProvinceChoice, type TaxField } from '@/composables/tax';
import { formatCurrency } from '@/services/helper';
import { PROVINCES, PROVINCE_CODES } from '@/services/tax';

const {
  year,
  province,
  provinceIsGuess,
  setProvince,
  takeHome,
  gains,
  employment,
  other,
  rrsp,
  fhsa,
  withheld,
  setFigure,
} = useTax();

const provinceOptions = computed(() =>
  [
    ...PROVINCE_CODES.map(code => ({ code: code as ProvinceChoice, name: PROVINCES[code].name })),
    { code: 'QC' as ProvinceChoice, name: 'Quebec' },
  ].sort((a, b) => a.name.localeCompare(b.name)),
);

const money = (value: number) => formatCurrency(value, true);

const display = (value: number, source: FigureSource) =>
  source === 'none' && value === 0 ? '' : money(value);

const employmentHint = computed(() => {
  switch (employment.value.source) {
    case 'entered':
      return `You entered this. YNAB shows ${money(takeHome.value)} take-home from your income sources.`;
    case 'rrsp-card':
      return 'The earned income on your RRSP card.';
    case 'take-home':
      return `A guess from ${money(takeHome.value)} take-home in YNAB, before tax, CPP and EI. Benefits and other payroll deductions make the real figure higher.`;
    default:
      return province.value
        ? 'No income for this year in YNAB yet.'
        : 'Pick a province to start from your take-home pay in YNAB.';
  }
});

function setMoney(field: TaxField, event: Event) {
  const element = event.target as HTMLInputElement;
  const cleaned = element.value.replace(/[$,\s]/g, '');
  if (cleaned === '') {
    setFigure(field, null);
    return;
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) {
    element.value = '';
    return;
  }
  setFigure(field, value);
}
</script>

<style scoped>
@reference '../../assets/styles/index.css';

.field {
  @apply flex flex-col gap-1 text-slate-400;
}

.input {
  @apply w-full rounded-lg bg-white/5 px-3 py-2 text-white tabular-nums ring-1 ring-white/10 outline-none focus:ring-blue-400;
}

.hint {
  @apply text-xs text-slate-500;
}

select.input option {
  @apply bg-slate-900;
}
</style>
