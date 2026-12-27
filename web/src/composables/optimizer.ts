import { computed, ref } from 'vue';
import useRoom from '@/composables/room';
import { RRSP_EARNED_INCOME_RATE, rrspLimit } from '@/services/limits';
import {
  DESTINATIONS,
  monthsLeft,
  optimizeContributions,
  type Destination,
  type OptimizeResult,
} from '@/services/optimize';
import { ROOM_TYPES } from '@/services/room';
import type { OptimizerSettings, RoomType } from '@/types';

/** Retirement income to assume when none is entered: 60% of this year's income. */
export const DEFAULT_RETIREMENT_SHARE = 0.6;

export interface MonthlyTarget {
  destination: Destination;
  total: number;
  months: number;
  /** The amount to put in each month, rounded up to the dollar; null when no months are left. */
  monthly: number | null;
}

// Inputs typed before a province is picked, kept until there's something to save.
const draft = ref<Partial<OptimizerSettings>>({});

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

export default function useOptimizer() {
  const { settings, summaries, movements, save } = useRoom();

  const saved = computed<Partial<OptimizerSettings> | null>(() =>
    settings.value.optimizer
      ? settings.value.optimizer
      : Object.keys(draft.value).length
        ? draft.value
        : null,
  );
  const today = new Date();
  const thisYear = today.getFullYear();

  const yearChoice = computed(() => saved.value?.year ?? 'next');
  const planYear = computed(() => (yearChoice.value === 'next' ? thisYear + 1 : thisYear));

  /** Earned income entered on the RRSP card, latest year first: a stand-in for this year's income. */
  const enteredIncome = computed(() => {
    const incomes = settings.value.rrsp?.earnedIncome ?? {};
    const years = Object.keys(incomes)
      .map(Number)
      .sort((a, b) => b - a);
    return years.length > 0 ? incomes[String(years[0])] : null;
  });

  /** Contributions to every TFSA, RRSP and FHSA in the last 12 months, as a starting guess at yearly savings. */
  const lastYearContributions = computed(() => {
    const cutoff = new Date(today);
    cutoff.setFullYear(cutoff.getFullYear() - 1);
    const from = cutoff.toISOString().substring(0, 10);
    const total = movements.value
      .filter(({ kind, date }) => kind === 'contribution' && date >= from)
      .reduce((sum, { amount }) => sum + Math.abs(amount), 0);
    return total > 0 ? roundTo(total, 100) : null;
  });

  const income = computed(() => saved.value?.income ?? enteredIncome.value);
  const savings = computed(() => saved.value?.savings ?? lastYearContributions.value);
  const retirementIncome = computed(
    () =>
      saved.value?.retirementIncome ??
      (income.value !== null ? roundTo(income.value * DEFAULT_RETIREMENT_SHARE, 1000) : null),
  );
  const firstHome = computed(() => saved.value?.firstHome ?? settings.value.fhsa !== null);
  const soon = computed(() => saved.value?.soon ?? 0);
  const province = computed(() => saved.value?.province ?? null);

  /** Room for the planned year from the room cards, or null when that account has no figures entered. */
  const room = computed(() => {
    const result = {} as Record<RoomType, number | null>;
    for (const type of ROOM_TYPES) {
      const summary = summaries.value[type];
      if (!summary) {
        result[type] = null;
        continue;
      }
      if (yearChoice.value === 'current') {
        result[type] = Math.max(0, summary.current?.remaining ?? 0);
        continue;
      }
      const next = summary.next;
      if (!next) {
        result[type] = null;
        continue;
      }
      let available = next.available;
      // without this year's earned income the card leaves next year's new RRSP room out: add it from the income
      if (type === 'rrsp' && next.missingIncome && income.value !== null)
        available += Math.min(income.value * RRSP_EARNED_INCOME_RATE, rrspLimit(next.year).amount);
      result[type] = Math.max(0, Math.round(available));
    }
    return result;
  });

  /** What's still needed before there's a plan to show. */
  const missing = computed(() => {
    const list: string[] = [];
    if (!province.value) list.push('province');
    if (income.value === null) list.push('income');
    if (savings.value === null) list.push('savings');
    return list;
  });

  const result = computed<OptimizeResult | null>(() => {
    if (missing.value.length > 0) return null;
    return optimizeContributions({
      province: province.value as NonNullable<typeof province.value>,
      year: planYear.value,
      income: income.value as number,
      savings: savings.value as number,
      retirementIncome: retirementIncome.value ?? 0,
      firstHome: firstHome.value,
      soon: soon.value,
      room: room.value,
    });
  });

  const targets = computed<MonthlyTarget[]>(() => {
    const plan = result.value;
    if (!plan) return [];
    return DESTINATIONS.filter(destination => plan.totals[destination] > 0).map(destination => {
      const total = plan.totals[destination];
      const months = monthsLeft(destination, planYear.value, today);
      return { destination, total, months, monthly: months > 0 ? Math.ceil(total / months) : null };
    });
  });

  /** Saves a change to the inputs with the room settings. Nothing is saved until a province is picked. */
  function update(changes: Partial<OptimizerSettings>) {
    const next: OptimizerSettings = {
      province: province.value as OptimizerSettings['province'],
      year: yearChoice.value,
      income: saved.value?.income ?? null,
      savings: saved.value?.savings ?? null,
      retirementIncome: saved.value?.retirementIncome ?? null,
      firstHome: firstHome.value,
      soon: soon.value,
      ...changes,
    };
    if (!next.province) {
      draft.value = { ...draft.value, ...changes };
      return;
    }
    draft.value = {};
    save({ optimizer: next });
  }

  return {
    thisYear,
    planYear,
    yearChoice,
    province,
    income,
    savings,
    retirementIncome,
    retirementIsGuess: computed(() => (saved.value?.retirementIncome ?? null) === null),
    savingsIsGuess: computed(() => (saved.value?.savings ?? null) === null && savings.value !== null),
    incomeIsGuess: computed(() => (saved.value?.income ?? null) === null && income.value !== null),
    firstHome,
    soon,
    room,
    missing,
    result,
    targets,
    update,
  };
}
