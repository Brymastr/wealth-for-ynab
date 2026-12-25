<template>
  <form class="flex flex-col gap-3 text-sm" :data-testid="`room-form-${props.type}`" @submit.prevent="submit">
    <!-- how to start -->
    <div
      v-if="props.type !== 'rrsp'"
      class="flex flex-wrap gap-1"
      role="group"
      aria-label="Where the figure comes from"
    >
      <button
        v-for="option of modeOptions"
        :key="option.value"
        type="button"
        class="rounded-full px-3 py-1 font-medium ring-1 transition"
        :class="
          mode === option.value
            ? 'bg-blue-400 text-slate-950 ring-blue-400'
            : 'text-slate-400 ring-white/10 hover:bg-white/5 hover:text-white'
        "
        :aria-pressed="mode === option.value"
        @click="mode = option.value"
      >
        {{ option.label }}
      </button>
    </div>

    <!-- TFSA -->
    <template v-if="props.type === 'tfsa'">
      <template v-if="mode === 'cra'">
        <p class="text-slate-400">CRA My Account shows your TFSA room on January 1 of this year.</p>
        <div class="grid grid-cols-2 gap-3">
          <label class="field">
            <span>Year</span>
            <select v-model.number="year" class="input">
              <option v-for="y of recentYears" :key="y" :value="y">{{ y }}</option>
            </select>
          </label>
          <label class="field">
            <span>Room on January 1</span>
            <input
              v-model="amount"
              class="input"
              inputmode="decimal"
              placeholder="$0"
              aria-label="TFSA room on January 1"
            />
          </label>
        </div>
      </template>
      <template v-else>
        <p class="text-slate-400">
          For when every TFSA contribution you've made is in YNAB. Room starts the year you turned 18, or 2009
          if that was earlier.
        </p>
        <label class="field">
          <span>Year you turned 18</span>
          <input
            v-model="otherYear"
            class="input"
            inputmode="numeric"
            placeholder="2009"
            aria-label="Year you turned 18"
          />
        </label>
      </template>
    </template>

    <!-- RRSP -->
    <template v-if="props.type === 'rrsp'">
      <p class="text-slate-400">
        Your notice of assessment shows your RRSP deduction limit for the year. Earned income is roughly your
        employment income, and lets me estimate the next year.
      </p>
      <div class="grid grid-cols-2 gap-3">
        <label class="field">
          <span>Year</span>
          <select v-model.number="year" class="input">
            <option v-for="y of recentYears" :key="y" :value="y">{{ y }}</option>
          </select>
        </label>
        <label class="field">
          <span>Deduction limit</span>
          <input
            v-model="amount"
            class="input"
            inputmode="decimal"
            placeholder="$0"
            aria-label="RRSP deduction limit"
          />
        </label>
      </div>
      <div v-for="y of incomeYears" :key="y" class="grid grid-cols-2 gap-3">
        <label class="field">
          <span>{{ y }} earned income</span>
          <input
            v-model="incomes[y]"
            class="input"
            inputmode="decimal"
            placeholder="Optional"
            :aria-label="`${y} earned income`"
          />
        </label>
        <label class="field">
          <span>{{ y }} pension adjustment</span>
          <input
            v-model="pensions[y]"
            class="input"
            inputmode="decimal"
            placeholder="Optional"
            :aria-label="`${y} pension adjustment`"
          />
        </label>
      </div>
    </template>

    <!-- FHSA -->
    <template v-if="props.type === 'fhsa'">
      <template v-if="mode === 'cra'">
        <p class="text-slate-400">CRA My Account shows your FHSA participation room for this year.</p>
        <div class="grid grid-cols-2 gap-3">
          <label class="field">
            <span>Year</span>
            <select v-model.number="year" class="input">
              <option v-for="y of fhsaYears" :key="y" :value="y">{{ y }}</option>
            </select>
          </label>
          <label class="field">
            <span>Participation room</span>
            <input
              v-model="amount"
              class="input"
              inputmode="decimal"
              placeholder="$0"
              aria-label="FHSA participation room"
            />
          </label>
        </div>
        <label class="field">
          <span>Contributed in earlier years</span>
          <input
            v-model="before"
            class="input"
            inputmode="decimal"
            placeholder="$0"
            aria-label="FHSA contributions in earlier years"
          />
        </label>
      </template>
      <template v-else>
        <p class="text-slate-400">For when every FHSA contribution you've made is in YNAB.</p>
        <label class="field">
          <span>Year you opened your first FHSA</span>
          <select v-model.number="otherYear" class="input" aria-label="Year you opened your first FHSA">
            <option v-for="y of fhsaYears" :key="y" :value="y">{{ y }}</option>
          </select>
        </label>
      </template>
    </template>

    <p v-if="error" class="text-rose-300">{{ error }}</p>

    <div class="flex flex-wrap gap-2 pt-1">
      <button
        type="submit"
        class="rounded-lg bg-blue-400 px-4 py-2 font-semibold text-slate-950 hover:bg-blue-300"
      >
        Save
      </button>
      <button
        v-if="props.canCancel"
        type="button"
        class="rounded-lg px-4 py-2 font-medium text-slate-300 ring-1 ring-white/15 hover:bg-white/5 hover:text-white"
        @click="emit('done')"
      >
        Cancel
      </button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import useRoom from '@/composables/room';
import { FHSA_FIRST_YEAR } from '@/services/limits';
import { fhsaStartFromOpening, rrspYear, tfsaStartFromAge } from '@/services/room';
import type { RoomType } from '@/types';

const props = defineProps<{ type: RoomType; canCancel?: boolean }>();
const emit = defineEmits<{ done: [] }>();

const { settings, save } = useRoom();

const thisYear = new Date().getFullYear();
const openRrspYear = rrspYear(new Date().toISOString().substring(0, 10));
const recentYears = Array.from({ length: 6 }, (_, i) => thisYear - i);
const fhsaYears = Array.from({ length: thisYear - FHSA_FIRST_YEAR + 1 }, (_, i) => thisYear - i);

const tfsa = settings.value.tfsa;
const rrsp = settings.value.rrsp;
const fhsa = settings.value.fhsa;

const mode = ref<'cra' | 'other'>('cra');
const year = ref(
  props.type === 'tfsa'
    ? (tfsa?.year ?? thisYear)
    : props.type === 'rrsp'
      ? (rrsp?.year ?? openRrspYear)
      : (fhsa?.year ?? thisYear),
);
const startAmount = props.type === 'tfsa' ? tfsa?.room : props.type === 'rrsp' ? rrsp?.limit : fhsa?.room;
const amount = ref(startAmount === undefined ? '' : String(startAmount));
const before = ref(fhsa?.contributedBefore ? String(fhsa.contributedBefore) : '');
const otherYear = ref<string | number>(props.type === 'fhsa' ? thisYear : '');

const incomes = reactive<Record<number, string>>({});
const pensions = reactive<Record<number, string>>({});
for (const [y, value] of Object.entries(rrsp?.earnedIncome ?? {})) incomes[Number(y)] = String(value);
for (const [y, value] of Object.entries(rrsp?.pensionAdjustment ?? {})) pensions[Number(y)] = String(value);

/** Earned income is needed for each year from the start through the open year, to work out the next one. */
const incomeYears = computed(() => {
  const years: number[] = [];
  for (let y = year.value; y <= Math.max(openRrspYear, year.value); y++) years.push(y);
  return years;
});

const modeOptions = computed(() => [
  { value: 'cra' as const, label: 'From CRA' },
  {
    value: 'other' as const,
    label: props.type === 'tfsa' ? 'From the year I turned 18' : 'From the year I opened it',
  },
]);

const error = ref('');

/** A dollar figure as typed: "$12,500.50" reads as 12500.5. Blank is null; anything else is NaN. */
function parseMoney(text: string | undefined) {
  const cleaned = (text ?? '').replace(/[$,\s]/g, '');
  if (cleaned === '') return null;
  return Number(cleaned);
}

function byYear(values: Record<number, string>, years: number[]) {
  const result: Record<string, number> = {};
  for (const y of years) {
    const value = parseMoney(values[y]);
    if (value !== null && !Number.isNaN(value)) result[String(y)] = value;
  }
  return result;
}

function submit() {
  error.value = '';
  if (props.type === 'tfsa' && mode.value === 'other') {
    const turned18 = Number(otherYear.value);
    if (!Number.isInteger(turned18) || turned18 < 1900 || turned18 > thisYear) {
      error.value = 'Enter the year as four digits, like 2009.';
      return;
    }
    save({ tfsa: tfsaStartFromAge(turned18) });
  } else if (props.type === 'fhsa' && mode.value === 'other') {
    save({ fhsa: fhsaStartFromOpening(Number(otherYear.value)) });
  } else {
    const value = parseMoney(amount.value);
    if (value === null || Number.isNaN(value) || value < 0) {
      error.value = 'Enter the figure in dollars, like 12,500.';
      return;
    }
    if (props.type === 'tfsa') save({ tfsa: { year: year.value, room: value } });
    if (props.type === 'rrsp') {
      save({
        rrsp: {
          year: year.value,
          limit: value,
          earnedIncome: byYear(incomes, incomeYears.value),
          pensionAdjustment: byYear(pensions, incomeYears.value),
        },
      });
    }
    if (props.type === 'fhsa') {
      const earlier = parseMoney(before.value) ?? 0;
      if (Number.isNaN(earlier) || earlier < 0) {
        error.value = 'Enter earlier contributions in dollars, or leave it blank.';
        return;
      }
      save({ fhsa: { year: year.value, room: value, contributedBefore: earlier } });
    }
  }
  emit('done');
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

select.input option {
  @apply bg-slate-900;
}
</style>
