<template>
  <Card class="flex flex-col gap-5 text-sm" data-testid="retirement-inputs">
    <p class="px-1 text-lg font-semibold text-white">Your numbers</p>

    <fieldset class="group">
      <legend>About you</legend>
      <div class="grid grid-cols-3 gap-3">
        <label class="field">
          <span>Born</span>
          <NumberInput
            :model-value="settings.birthYear"
            label="Year you were born"
            @update:model-value="set('birthYear', $event)"
          />
        </label>
        <label class="field">
          <span>Retire at</span>
          <NumberInput
            :model-value="settings.retireAge"
            label="Retirement age"
            :min="inputs.age"
            :max="80"
            @update:model-value="set('retireAge', $event)"
          />
        </label>
        <label class="field">
          <span>Plan to age</span>
          <NumberInput
            :model-value="settings.planToAge"
            label="Plan to age"
            :min="70"
            :max="110"
            @update:model-value="set('planToAge', $event)"
          />
        </label>
      </div>
    </fieldset>

    <fieldset class="group">
      <legend>Money</legend>
      <label class="field">
        <span>Saved for retirement today</span>
        <NumberInput
          :model-value="settings.startingBalance"
          label="Saved for retirement today"
          :placeholder="money(figures.startingBalance)"
          nullable
          @update:model-value="set('startingBalance', $event)"
        />
        <small>{{ fromYnab(settings.startingBalance, figures.startingBalance, balanceSource) }}</small>
      </label>
      <label class="flex items-center gap-2 text-slate-400">
        <input
          type="checkbox"
          class="h-4 w-4 accent-blue-400"
          :checked="settings.includeCash"
          @change="set('includeCash', ($event.target as HTMLInputElement).checked)"
        />
        Count cash accounts too
      </label>
      <label class="field">
        <span>Saved each month until you retire</span>
        <NumberInput
          :model-value="settings.monthlySaving"
          label="Saved each month"
          :placeholder="money(figures.monthlySaving)"
          nullable
          @update:model-value="set('monthlySaving', $event)"
        />
        <small>{{
          fromYnab(settings.monthlySaving, figures.monthlySaving, averageSource('income less spending'))
        }}</small>
      </label>
      <label class="field">
        <span>Spending a year in retirement</span>
        <NumberInput
          :model-value="settings.annualSpending"
          label="Spending a year in retirement"
          :placeholder="money(figures.annualSpending)"
          nullable
          :min="0"
          @update:model-value="set('annualSpending', $event)"
        />
        <small>{{
          fromYnab(settings.annualSpending, figures.annualSpending, averageSource('spending'))
        }}</small>
      </label>
    </fieldset>

    <fieldset class="group">
      <legend>Assumptions</legend>
      <div class="grid grid-cols-3 gap-3">
        <label class="field">
          <span>Return</span>
          <NumberInput
            :model-value="settings.returnRate"
            label="Average return after inflation, percent"
            decimals
            :min="-5"
            :max="15"
            @update:model-value="set('returnRate', $event)"
          />
        </label>
        <label class="field">
          <span>Swings</span>
          <NumberInput
            :model-value="settings.volatility"
            label="Yearly swings in returns, percent"
            decimals
            :min="0"
            :max="40"
            @update:model-value="set('volatility', $event)"
          />
        </label>
        <label class="field">
          <span>Tax</span>
          <NumberInput
            :model-value="settings.withdrawalTax"
            label="Tax on withdrawals, percent"
            decimals
            :min="0"
            :max="60"
            @update:model-value="set('withdrawalTax', $event)"
          />
        </label>
      </div>
      <small>
        Percents a year. Return is after inflation; 5% is about what a balanced mix of stocks and bonds has
        earned. Tax is the average on what you take out; TFSA withdrawals aren't taxed and RRSP ones are.
      </small>
    </fieldset>

    <fieldset class="group">
      <legend>CPP and OAS</legend>
      <div class="grid grid-cols-2 gap-3">
        <label class="field">
          <span>CPP a month</span>
          <NumberInput
            :model-value="settings.cpp.monthly"
            label="CPP a month"
            :min="0"
            @update:model-value="setPension('cpp', 'monthly', $event)"
          />
        </label>
        <label class="field">
          <span>From age</span>
          <NumberInput
            :model-value="settings.cpp.startAge"
            label="CPP from age"
            :min="60"
            :max="70"
            @update:model-value="setPension('cpp', 'startAge', $event)"
          />
        </label>
        <label class="field">
          <span>OAS a month</span>
          <NumberInput
            :model-value="settings.oas.monthly"
            label="OAS a month"
            :min="0"
            @update:model-value="setPension('oas', 'monthly', $event)"
          />
        </label>
        <label class="field">
          <span>From age</span>
          <NumberInput
            :model-value="settings.oas.startAge"
            label="OAS from age"
            :min="65"
            :max="70"
            @update:model-value="setPension('oas', 'startAge', $event)"
          />
        </label>
      </div>
      <small>In today's dollars. My Service Canada Account shows your CPP estimate.</small>
    </fieldset>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Card from '@/components/General/Card.vue';
import NumberInput from './NumberInput.vue';
import useRetirement from '@/composables/retirement';
import { money } from '@/components/StatsPage/format';
import type { PlanInputs, PlannerSettings } from '@/services/retirement';

const props = defineProps<{ inputs: PlanInputs }>();
const inputs = computed(() => props.inputs);
const { settings, figures, save } = useRetirement();

function set<K extends keyof PlannerSettings>(key: K, value: PlannerSettings[K] | null) {
  // only the money fields take null (use YNAB's figure); a cleared age keeps what it had
  if (value === null && !['startingBalance', 'monthlySaving', 'annualSpending', 'birthYear'].includes(key))
    return;
  if (key === 'birthYear' && value === null) return;
  save({ [key]: value } as Partial<PlannerSettings>);
}

function setPension(which: 'cpp' | 'oas', key: 'monthly' | 'startAge', value: number | null) {
  if (value === null) return;
  save({ [which]: { ...settings.value[which], [key]: value } });
}

const balanceSource = 'What your accounts grouped as Investments and Registered on the Stats page hold';
const averageSource = (what: string) =>
  `Your average ${what} over the last ${figures.value.months} finished months in YNAB`;

function fromYnab(own: number | null, ynab: number, source: string) {
  if (own === null) return `${source}. Type a figure to use your own.`;
  return `Your own figure. YNAB shows ${money(ynab)}; clear the box to use it.`;
}
</script>

<style scoped>
@reference '../../assets/styles/index.css';

.group {
  @apply flex flex-col gap-3 px-1;
}

legend {
  @apply mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase;
}

.field {
  @apply flex min-w-0 flex-col gap-1 text-slate-400;
}

small {
  @apply text-xs text-slate-500;
}
</style>
