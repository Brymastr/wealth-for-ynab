import { computed, ref } from 'vue';
import useAcb from '@/composables/acb';
import useIncome from '@/composables/income';
import useRoom from '@/composables/room';
import { addDays } from '@/services/acb';
import { FHSA_ANNUAL_LIMIT, FHSA_MAX_CARRY_FORWARD, rrspLimit } from '@/services/limits';
import { isProvince, type Province } from '@/services/tax';
import { ESTIMATE_RULES_YEAR, grossFromTakeHome, summarizeTaxYear } from '@/services/taxEstimate';
import type { TaxSettings } from '@/types';

/** Where a figure on the page came from: typed in, the RRSP card, YNAB, or nowhere yet. */
export type FigureSource = 'entered' | 'rrsp-card' | 'take-home' | 'ynab' | 'none';

export type TaxField = 'employment' | 'other' | 'rrsp' | 'fhsa' | 'withheld';

/** The province picker also offers Quebec, which the estimate doesn't cover. */
export type ProvinceChoice = Province | 'QC';

const emptyTax = (): TaxSettings => ({
  province: null,
  employment: {},
  other: {},
  rrsp: {},
  fhsa: {},
  withheld: {},
});

// Shared by everything on the page.
const chosenYear = ref<number | null>(null);
// Quebec can be picked but not saved (there's no estimate for it).
const quebec = ref(false);

/** The last day an RRSP contribution can count for the year before: the 60th day of `year`. */
const firstDaysEnd = (year: number) => addDays(`${year}-01-01`, 59);

export default function useTax() {
  const { summary, loaded: incomeLoaded, loadData: loadIncome } = useIncome();
  const {
    settings: roomSettings,
    movements,
    loaded: roomLoaded,
    loading: roomLoading,
    loadData: loadRoom,
    save,
  } = useRoom();
  const { years: gainYears, loaded: gainsLoaded, load: loadGains } = useAcb();

  const thisYear = new Date().getFullYear();
  const saved = computed<TaxSettings>(() => ({ ...emptyTax(), ...(roomSettings.value.tax ?? {}) }));

  const province = computed<ProvinceChoice | null>(() => {
    if (quebec.value) return 'QC';
    const own = saved.value.province;
    if (own && isProvince(own)) return own;
    const fromOptimizer = roomSettings.value.optimizer?.province;
    return fromOptimizer && isProvince(fromOptimizer) ? fromOptimizer : null;
  });
  const provinceIsGuess = computed(() => !quebec.value && !saved.value.province && province.value !== null);

  /** Years with income or gains in them, and this one, newest first. */
  const years = computed(() => {
    const all = new Set<number>([thisYear]);
    for (const { year } of summary.value.years) if (year <= thisYear) all.add(year);
    for (const { year } of gainYears.value) if (year <= thisYear) all.add(year);
    return [...all].sort((a, b) => b - a);
  });
  const year = computed(() => chosenYear.value ?? thisYear);

  const takeHome = computed(() => summary.value.years.find(entry => entry.year === year.value)?.total ?? 0);
  const gains = computed(() => gainYears.value.find(entry => entry.year === year.value) ?? null);

  const contributions = (type: 'rrsp' | 'fhsa', from: string, to: string) =>
    movements.value
      .filter(
        move => move.roomType === type && move.kind === 'contribution' && move.date > from && move.date <= to,
      )
      .reduce((sum, { amount }) => sum + Math.abs(amount), 0);

  /** RRSP contributions after the first 60 days of the year, through the first 60 days of the next. */
  const rrspFromYnab = computed(() =>
    Math.round(
      Math.min(
        contributions('rrsp', firstDaysEnd(year.value), firstDaysEnd(year.value + 1)),
        rrspLimit(year.value).amount,
      ),
    ),
  );
  /** FHSA contributions in the calendar year (the FHSA has no first-60-days rule). */
  const fhsaFromYnab = computed(() =>
    Math.round(
      Math.min(
        contributions('fhsa', `${year.value - 1}-12-31`, `${year.value}-12-31`),
        FHSA_ANNUAL_LIMIT + FHSA_MAX_CARRY_FORWARD,
      ),
    ),
  );

  const entered = (field: TaxField) => saved.value[field][String(year.value)] ?? null;

  const employment = computed<{ amount: number; source: FigureSource }>(() => {
    const own = entered('employment');
    if (own !== null) return { amount: own, source: 'entered' };
    const fromCard = roomSettings.value.rrsp?.earnedIncome?.[String(year.value)];
    if (fromCard !== undefined) return { amount: fromCard, source: 'rrsp-card' };
    const known = province.value && province.value !== 'QC' ? province.value : null;
    if (known && takeHome.value > 0)
      return { amount: grossFromTakeHome(takeHome.value, known), source: 'take-home' };
    return { amount: 0, source: 'none' };
  });

  const deduction = (field: 'rrsp' | 'fhsa', fromYnab: number) => {
    const own = entered(field);
    if (own !== null) return { amount: own, source: 'entered' as FigureSource };
    return { amount: fromYnab, source: (fromYnab > 0 ? 'ynab' : 'none') as FigureSource };
  };
  const rrsp = computed(() => deduction('rrsp', rrspFromYnab.value));
  const fhsa = computed(() => deduction('fhsa', fhsaFromYnab.value));
  const other = computed(() => entered('other') ?? 0);
  const withheld = computed(() => entered('withheld'));

  const result = computed(() => {
    const code = province.value;
    if (!code || code === 'QC') return null;
    return summarizeTaxYear(
      {
        province: code,
        employment: employment.value.amount,
        other: other.value,
        capitalGain: gains.value?.gain ?? 0,
        rrsp: rrsp.value.amount,
        fhsa: fhsa.value.amount,
      },
      withheld.value,
    );
  });

  function saveTax(changes: Partial<TaxSettings>) {
    save({ tax: { ...saved.value, ...changes } });
  }

  function setProvince(choice: ProvinceChoice) {
    if (choice === 'QC') {
      quebec.value = true;
      return;
    }
    quebec.value = false;
    saveTax({ province: choice });
  }

  /** Saves a figure typed in for the year shown, or clears it (null) to go back to the starting figure. */
  function setFigure(field: TaxField, amount: number | null) {
    const key = String(year.value);
    const next = { ...saved.value[field] };
    if (amount === null) delete next[key];
    else next[key] = Math.round(amount * 100) / 100;
    saveTax({ [field]: next });
  }

  function setYear(value: number) {
    chosenYear.value = value;
  }

  /** Loads what the page needs: income from YNAB, registered accounts for contributions, and the trades. */
  function load() {
    const work: Promise<unknown>[] = [];
    if (!incomeLoaded.value) work.push(loadIncome());
    if (!roomLoaded.value && !roomLoading.value) work.push(loadRoom());
    if (!gainsLoaded.value) work.push(loadGains());
    return Promise.allSettled(work);
  }

  return {
    thisYear,
    rulesYear: ESTIMATE_RULES_YEAR,
    years,
    year,
    setYear,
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
    result,
    setFigure,
    incomeLoaded,
    roomLoaded,
    gainsLoaded,
    load,
  };
}
