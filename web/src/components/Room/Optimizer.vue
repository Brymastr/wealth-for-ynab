<template>
  <Card class="flex flex-col gap-5" data-testid="optimizer">
    <!-- header -->
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-lg font-semibold text-white">Where to put your savings</p>
        <p class="text-sm text-slate-500">
          A suggested split across your FHSA, RRSP and TFSA, with monthly YNAB targets to match.
        </p>
      </div>
      <div class="flex flex-wrap gap-1" role="group" aria-label="Year to plan">
        <button
          v-for="option of yearOptions"
          :key="option.value"
          type="button"
          class="rounded-full px-3 py-1 text-sm font-medium ring-1 transition"
          :class="
            yearChoice === option.value
              ? 'bg-blue-400 text-slate-950 ring-blue-400'
              : 'text-slate-400 ring-white/10 hover:bg-white/5 hover:text-white'
          "
          :aria-pressed="yearChoice === option.value"
          :data-testid="`optimizer-year-${option.value}`"
          @click="update({ year: option.value })"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <!-- inputs -->
      <form class="flex flex-col gap-3 text-sm lg:col-span-2" @submit.prevent>
        <label class="field">
          <span>Province or territory</span>
          <select
            class="input"
            :value="province ?? ''"
            aria-label="Province or territory"
            @change="update({ province: ($event.target as HTMLSelectElement).value as Province })"
          >
            <option value="" disabled>Pick one</option>
            <option v-for="code of PROVINCE_CODES" :key="code" :value="code">
              {{ PROVINCES[code].name }}
            </option>
          </select>
        </label>

        <label class="field">
          <span>{{ planYear }} income before deductions</span>
          <input
            class="input"
            inputmode="decimal"
            placeholder="$0"
            :value="display(income)"
            :aria-label="`${planYear} income`"
            @change="setMoney('income', $event)"
          />
          <span v-if="incomeIsGuess" class="hint">From the earned income on your RRSP card.</span>
        </label>

        <label class="field">
          <span>Savings to put away in {{ planYear }}</span>
          <input
            class="input"
            inputmode="decimal"
            placeholder="$0"
            :value="display(savings)"
            :aria-label="`Savings for ${planYear}`"
            @change="setMoney('savings', $event)"
          />
          <span v-if="savingsIsGuess" class="hint">What went into these accounts in the last 12 months.</span>
        </label>

        <label class="field">
          <span>Yearly income in retirement, in today's dollars</span>
          <input
            class="input"
            inputmode="decimal"
            placeholder="$0"
            :value="display(retirementIncome)"
            aria-label="Retirement income"
            @change="setMoney('retirementIncome', $event)"
          />
          <span v-if="retirementIsGuess && retirementIncome !== null" class="hint">
            A guess at 60% of your income. Pensions, CPP, OAS and RRSP withdrawals all count.
          </span>
        </label>

        <label class="field">
          <span>Part you'll need within a few years</span>
          <input
            class="input"
            inputmode="decimal"
            placeholder="$0"
            :value="display(soon)"
            aria-label="Needed within a few years"
            @change="setMoney('soon', $event)"
          />
        </label>

        <label class="flex items-start gap-2 pt-1 text-slate-300">
          <input
            type="checkbox"
            class="mt-0.5 h-4 w-4 accent-blue-400"
            :checked="firstHome"
            aria-label="First-time home buyer"
            @change="update({ firstHome: ($event.target as HTMLInputElement).checked })"
          />
          <span>
            I'm a first-time home buyer
            <span class="block text-slate-500"
              >You haven't lived in a home you or your spouse owned in the last four years.</span
            >
          </span>
        </label>
      </form>

      <!-- the plan -->
      <div class="flex flex-col gap-4 lg:col-span-3" aria-live="polite">
        <p
          v-if="!result"
          class="rounded-lg bg-white/5 px-3 py-3 text-slate-300"
          data-testid="optimizer-missing"
        >
          {{ missingText }}
        </p>

        <template v-else>
          <div>
            <p class="text-sm font-medium text-slate-400">Suggested for {{ planYear }}</p>
            <div
              class="mt-2 flex h-3 overflow-hidden rounded-full bg-white/10"
              role="img"
              :aria-label="barLabel"
            >
              <div
                v-for="target of targets"
                :key="target.destination"
                class="h-full"
                :class="colour[target.destination]"
                :style="{ width: `${(target.total / totalPlanned) * 100}%` }"
              ></div>
            </div>
          </div>

          <ul class="flex flex-col divide-y divide-white/10" data-testid="optimizer-plan">
            <li
              v-for="target of targets"
              :key="target.destination"
              class="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
              :data-testid="`optimizer-${target.destination}`"
            >
              <div class="min-w-0">
                <p class="flex items-center gap-2 font-medium text-white">
                  <span class="h-2.5 w-2.5 shrink-0 rounded-full" :class="colour[target.destination]"></span>
                  {{ destinationLabel[target.destination] }}
                  <span class="tabular-nums" data-testid="optimizer-amount">{{ money(target.total) }}</span>
                </p>
                <p v-for="line of reasons[target.destination]" :key="line" class="text-sm text-slate-400">
                  {{ line }}
                </p>
              </div>
              <div class="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                <template v-if="target.monthly !== null">
                  <p class="text-sm text-slate-300 tabular-nums" data-testid="optimizer-monthly">
                    {{ money(target.monthly) }}/month
                    <span class="text-slate-500">× {{ target.months }}</span>
                  </p>
                  <button
                    type="button"
                    class="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-400 ring-1 ring-white/10 hover:bg-white/5 hover:text-white"
                    :aria-label="`Copy the ${destinationLabel[target.destination]} monthly target`"
                    @click="copy(target.destination, target.monthly)"
                  >
                    {{ copied === target.destination ? 'Copied' : 'Copy' }}
                  </button>
                </template>
                <p v-else class="text-sm text-slate-500">No months left in {{ planYear }}</p>
              </div>
            </li>
          </ul>

          <p v-if="result.refund > 0" class="text-slate-300" data-testid="optimizer-refund">
            Deducting {{ money(result.deducted) }} could save about
            <span class="font-semibold text-white">{{ money(result.refund) }}</span> in {{ planYear }} tax.
            Your top rate goes from {{ percent(result.rateNow) }} to {{ percent(result.rateAfter) }}, against
            about {{ percent(result.retirementRate) }} in retirement.
          </p>
          <p v-else class="text-slate-300" data-testid="optimizer-refund">
            Your top rate now ({{ percent(result.rateNow) }}) is no higher than the
            {{ percent(result.retirementRate) }} you'd likely pay in retirement, so an RRSP deduction this
            year wouldn't save tax overall.
          </p>

          <p class="text-sm text-slate-400">
            For YNAB, set a monthly target of that amount on the category you save each account from. The
            months are counted to {{ deadlineText }}.
          </p>

          <ul v-if="notes.length > 0" class="flex flex-col gap-1 text-sm text-slate-400">
            <li v-for="note of notes" :key="note">{{ note }}</li>
          </ul>
        </template>

        <p
          class="rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-200 ring-1 ring-amber-400/30"
          data-testid="optimizer-disclaimer"
        >
          This is an estimate, not tax advice. It uses {{ TAX_YEAR }} federal and provincial bracket rates
          from
          <a :href="TAX_SOURCE" target="_blank" rel="noopener" class="underline hover:text-amber-100">CRA</a>
          and leaves out credits, surtaxes, OAS clawback and benefits that depend on income. Quebec isn't
          covered.
        </p>
      </div>
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Card from '@/components/General/Card.vue';
import useOptimizer from '@/composables/optimizer';
import { destinationLabel, type Destination } from '@/services/optimize';
import { PROVINCES, PROVINCE_CODES, TAX_SOURCE, TAX_YEAR, type Province } from '@/services/tax';
import { roomTypeLabel } from '@/services/room';
import { formatCurrency } from '@/services/helper';
import type { OptimizerSettings, RoomType } from '@/types';

const {
  thisYear,
  planYear,
  yearChoice,
  province,
  income,
  savings,
  retirementIncome,
  retirementIsGuess,
  savingsIsGuess,
  incomeIsGuess,
  firstHome,
  soon,
  missing,
  result,
  targets,
  update,
} = useOptimizer();

const yearOptions = [
  { value: 'current' as const, label: `Rest of ${thisYear}` },
  { value: 'next' as const, label: String(thisYear + 1) },
];

const colour: Record<Destination, string> = {
  fhsa: 'bg-amber-300',
  rrsp: 'bg-blue-400',
  tfsa: 'bg-emerald-400',
  taxable: 'bg-slate-400',
};

const money = (value: number) => formatCurrency(value, true);
const percent = (rate: number) => `${(Math.round(rate * 1000) / 10).toFixed(1)}%`;
const display = (value: number | null) => (value === null ? '' : money(value));

/** A dollar figure as typed: "$12,500" reads as 12500. Blank clears it; anything else is ignored. */
function setMoney(field: 'income' | 'savings' | 'retirementIncome' | 'soon', event: Event) {
  const element = event.target as HTMLInputElement;
  const cleaned = element.value.replace(/[$,\s]/g, '');
  const value = cleaned === '' ? null : Number(cleaned);
  if (value !== null && (!Number.isFinite(value) || value < 0)) {
    element.value = display({ income, savings, retirementIncome, soon }[field].value);
    return;
  }
  const changes: Partial<OptimizerSettings> =
    field === 'soon' ? { soon: value ?? 0 } : { [field]: value === null ? null : Math.round(value) };
  update(changes);
}

const totalPlanned = computed(() => targets.value.reduce((sum, { total }) => sum + total, 0) || 1);

const barLabel = computed(() =>
  targets.value
    .map(({ destination, total }) => `${destinationLabel[destination]} ${money(total)}`)
    .join(', '),
);

const missingText = computed(() => {
  const names: Record<string, string> = {
    province: 'your province',
    income: `your ${planYear.value} income`,
    savings: 'how much you plan to save',
  };
  const list = missing.value.map(item => names[item]);
  const joined = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0];
  return `Add ${joined} to see where your savings would do the most.`;
});

const reasons = computed(() => {
  const plan = result.value;
  const lines: Record<Destination, string[]> = { fhsa: [], rrsp: [], tfsa: [], taxable: [] };
  if (!plan) return lines;
  for (const step of plan.steps) {
    const amount = money(step.amount);
    const line = (() => {
      switch (step.reason) {
        case 'soon':
          return step.destination === 'tfsa'
            ? `${amount} you'll need soon: it grows tax-free and comes out any time.`
            : `${amount} you'll need soon, past your TFSA room: a high-interest savings account.`;
        case 'fhsa':
          return `Deductible now, and tax-free when you take it out for a first home. If you don't buy, it can move to your RRSP without using RRSP room.`;
        case 'rrsp-deduct':
          return `Deduct ${amount}: it saves about ${money(step.taxSaved)} now, at rates above the ${percent(plan.retirementRate)} you'd likely pay taking it out.`;
        case 'tfsa':
          return `${amount} that grows tax-free and comes out tax-free, once the RRSP deduction stops paying more than it costs later.`;
        case 'rrsp-later':
          return `${amount} more with your TFSA full. Its growth is still sheltered; save the deduction for a year your income is higher.`;
        case 'overflow':
          return `${amount} past all your room for ${planYear.value}.`;
      }
    })();
    lines[step.destination].push(line);
  }
  return lines;
});

const deadlineText = computed(() => {
  const hasRrsp = targets.value.some(({ destination }) => destination === 'rrsp');
  const end = `December ${planYear.value}`;
  return hasRrsp ? `${end}, and to February ${planYear.value + 1} for the RRSP` : end;
});

const notes = computed(() => {
  const plan = result.value;
  if (!plan) return [];
  const list: string[] = [];
  const estimated = (Object.keys(plan.room) as RoomType[]).filter(type => plan.room[type].estimated);
  if (estimated.length > 0) {
    const names = estimated.map(type => roomTypeLabel[type]).join(' and ');
    list.push(
      `There are no figures for your ${names} yet, so this uses one year's new room. Add them above to make it exact.`,
    );
  }
  if (yearChoice.value === 'next')
    list.push(`${planYear.value} room assumes nothing more goes in before then.`);
  if (firstHome.value && plan.room.fhsa.available === 0)
    list.push('Your FHSA has no room left for this year.');
  return list;
});

const copied = ref<Destination | null>(null);
async function copy(destination: Destination, amount: number) {
  try {
    await navigator.clipboard.writeText(String(amount));
    copied.value = destination;
    setTimeout(() => {
      if (copied.value === destination) copied.value = null;
    }, 1500);
  } catch {
    copied.value = null;
  }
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
