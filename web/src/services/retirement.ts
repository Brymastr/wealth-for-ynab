import { randomNormal, seededRandom } from '@/api/random';
import { fullMonths, totalSpending } from '@/services/stats';
import type { AccountGroup, StatsData } from '@/statsTypes';

/**
 * The retirement planner.
 *
 * Everything is in today's dollars, so the return is a real return (after inflation) and spending in
 * retirement is what the same life costs now. Each simulated path walks one year at a time from today to the
 * plan-to age: before retirement the year's saving goes in, after it the year's spending (less CPP and OAS,
 * grossed up for tax on withdrawals) comes out, and the balance grows by that path's return for the year.
 * Returns are drawn from a lognormal curve with the chosen average and volatility.
 *
 * Every plan and every what-if scenario walks the same random market paths, so the difference between two
 * results is the change itself and not luck.
 */

export const SIMULATIONS = 1000;
/** The chance of the money lasting that counts as a plan that works. */
export const GOOD_ENOUGH = 0.9;
export const MAX_SCENARIOS = 5;
export const MAX_CHANGES = 8;
/** The 4% rule, for the FIRE number. */
export const SAFE_WITHDRAWAL = 0.04;
/** The latest retirement age the planner looks at. */
export const LATEST_RETIREMENT = 80;

export type ChangeKind = 'saving' | 'spending' | 'cost' | 'windfall' | 'retireAge' | 'returnRate';

/**
 * One what-if change.
 * - saving: amount more (or, negative, less) saved each month from fromAge to toAge, like a raise or a pay cut.
 *   Only counts before retirement.
 * - spending: amount more (or less) spent each month from fromAge to toAge. Before retirement it comes out of
 *   saving; after, it adds to what's withdrawn.
 * - cost: a one-time cost at fromAge, like a car or a cottage.
 * - windfall: a one-time amount in at fromAge, like an inheritance or a house sale.
 * - retireAge: retire at age `amount` instead.
 * - returnRate: an average real return of `amount` percent a year instead.
 * toAge null means for good (spending) or until retirement (saving).
 */
export interface PlanChange {
  kind: ChangeKind;
  amount: number;
  fromAge: number;
  toAge: number | null;
}

export interface Scenario {
  id: string;
  name: string;
  /** Shown on the chart and in the comparison. */
  on: boolean;
  changes: PlanChange[];
}

/** A government pension in today's dollars a month, from an age. */
export interface Pension {
  monthly: number;
  startAge: number;
}

/** What the user saves for the planner, per plan. Null figures mean "use what YNAB shows". */
export interface PlannerSettings {
  birthYear: number | null;
  retireAge: number;
  planToAge: number;
  startingBalance: number | null;
  monthlySaving: number | null;
  /** A year of spending in retirement, today's dollars. */
  annualSpending: number | null;
  /** Count cash accounts as part of the retirement money. */
  includeCash: boolean;
  /** Average real return, percent a year. */
  returnRate: number;
  /** How much returns swing from year to year (standard deviation), percent. */
  volatility: number;
  /** Average tax on money withdrawn in retirement, percent. */
  withdrawalTax: number;
  cpp: Pension;
  oas: Pension;
  scenarios: Scenario[];
}

export const emptyPlannerSettings = (): PlannerSettings => ({
  birthYear: null,
  retireAge: 60,
  planToAge: 95,
  startingBalance: null,
  monthlySaving: null,
  annualSpending: null,
  includeCash: false,
  returnRate: 5,
  volatility: 12,
  withdrawalTax: 15,
  cpp: { monthly: 0, startAge: 65 },
  oas: { monthly: 0, startAge: 65 },
  scenarios: [],
});

/** The plan's inputs once YNAB's figures are filled in for the blanks. */
export interface PlanInputs {
  age: number;
  retireAge: number;
  planToAge: number;
  startingBalance: number;
  monthlySaving: number;
  annualSpending: number;
  returnRate: number;
  volatility: number;
  withdrawalTax: number;
  cpp: Pension;
  oas: Pension;
}

/** One age on the chart: the spread of balances across paths at the start of that year. */
export interface AgePoint {
  age: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

export interface PlanResult {
  retireAge: number;
  /** Share of paths where the money lasts to the plan-to age. */
  success: number;
  /** The earliest retirement age with at least GOOD_ENOUGH success, or null if none up to LATEST_RETIREMENT. */
  earliestAge: number | null;
  /** Median balance on the day of retirement. */
  atRetirement: number;
  /** Median balance left at the plan-to age (0 when most paths run out). */
  atEnd: number;
  /** In paths that run out, the median age it happens. */
  runsOutAge: number | null;
  /** A year's withdrawals (after pensions, before tax is taken out) at retirement, divided by 4%. */
  fireNumber: number;
  points: AgePoint[];
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Gaussian draws shared by every plan: one row per path, one column per year ahead. */
export function marketDraws(paths: number, years: number, seed = 1): Float64Array[] {
  const random = seededRandom(seed);
  return Array.from({ length: paths }, () => {
    const row = new Float64Array(years);
    for (let i = 0; i < years; i++) row[i] = randomNormal(random);
    return row;
  });
}

/** Turns a standard normal draw into a year's return, lognormal with this average and volatility. */
export function yearReturn(draw: number, average: number, volatility: number) {
  const m = 1 + average / 100;
  const s = volatility / 100;
  const sigma2 = Math.log(1 + (s * s) / (m * m));
  const mu = Math.log(m) - sigma2 / 2;
  return Math.exp(mu + Math.sqrt(sigma2) * draw) - 1;
}

const appliesAt = (change: PlanChange, age: number) =>
  age >= change.fromAge && (change.toAge === null || age <= change.toAge);

/** Applies a scenario's age and return changes to the plan's inputs; the last one of each kind wins. */
export function withScenario(inputs: PlanInputs, scenario?: Scenario | null): PlanInputs {
  if (!scenario) return inputs;
  let next = inputs;
  for (const change of scenario.changes) {
    if (change.kind === 'retireAge') next = { ...next, retireAge: clamp(Math.round(change.amount), 18, 100) };
    if (change.kind === 'returnRate') next = { ...next, returnRate: clamp(change.amount, -5, 15) };
  }
  return next;
}

/** What one year looks like on every path: money in or out at its start, and money in or out over it. */
interface YearFlow {
  age: number;
  /** One-time costs and windfalls, at the start of the year. */
  lump: number;
  /** Saving (positive) or withdrawals (negative) over the year. */
  flow: number;
}

export function yearFlows(inputs: PlanInputs, changes: PlanChange[] = []): YearFlow[] {
  const flows: YearFlow[] = [];
  const keep = 1 - clamp(inputs.withdrawalTax, 0, 90) / 100;
  for (let age = inputs.age; age < inputs.planToAge; age++) {
    let lump = 0;
    let extraSaving = 0;
    let extraSpending = 0;
    for (const change of changes) {
      if (change.kind === 'cost' && change.fromAge === age) lump -= change.amount;
      if (change.kind === 'windfall' && change.fromAge === age) lump += change.amount;
      if (change.kind === 'saving' && appliesAt(change, age)) extraSaving += change.amount;
      if (change.kind === 'spending' && appliesAt(change, age)) extraSpending += change.amount;
    }

    let flow: number;
    if (age < inputs.retireAge) {
      flow = 12 * (inputs.monthlySaving + extraSaving - extraSpending);
    } else {
      const pensions =
        (age >= inputs.cpp.startAge ? inputs.cpp.monthly : 0) +
        (age >= inputs.oas.startAge ? inputs.oas.monthly : 0);
      const need = inputs.annualSpending + 12 * (extraSpending - pensions);
      // pensions bigger than spending don't top up the savings: the extra is just spent
      flow = need > 0 ? -need / keep : 0;
    }
    flows.push({ age, lump, flow });
  }
  return flows;
}

function percentile(sorted: Float64Array, share: number) {
  if (sorted.length === 0) return 0;
  const position = (sorted.length - 1) * share;
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

interface RunOutcome {
  success: number;
  /** balances[year][path], at the start of each year, plus the plan-to age at the end. */
  balances: Float64Array[];
  runsOutAges: number[];
}

/** Each year's return on each path, returns[year][path], for the plan's average and volatility. */
type Returns = Float64Array[];

function returnsFor(inputs: PlanInputs, draws: Float64Array[]): Returns {
  const years = Math.max(0, inputs.planToAge - inputs.age);
  return Array.from({ length: years }, (_, year) =>
    Float64Array.from(draws, row => yearReturn(row[year] ?? 0, inputs.returnRate, inputs.volatility)),
  );
}

/** Walks every path through the years. Withdrawals come out at the start of the year, saving goes in mid-year. */
function run(
  inputs: PlanInputs,
  changes: PlanChange[],
  draws: Float64Array[],
  keepBalances: boolean,
  returns: Returns = returnsFor(inputs, draws),
): RunOutcome {
  const flows = yearFlows(inputs, changes);
  const paths = draws.length;
  const balances: Float64Array[] = keepBalances
    ? Array.from({ length: flows.length + 1 }, () => new Float64Array(paths))
    : [];
  const runsOutAges: number[] = [];
  let lasted = 0;

  for (let path = 0; path < paths; path++) {
    let balance = inputs.startingBalance;
    let ranOut = false;
    for (let year = 0; year < flows.length; year++) {
      if (keepBalances) balances[year][path] = balance;
      const { lump, flow, age } = flows[year];
      const r = returns[year][path];
      balance += lump;
      if (flow < 0) balance = (balance + flow) * (1 + r);
      else balance = balance * (1 + r) + flow * (1 + r / 2);
      // a shortfall before retirement (a big cost, saving below zero) is borrowed against later saving; once
      // retired, money that's gone is gone
      if (balance < 0 && age >= inputs.retireAge) {
        if (!ranOut) runsOutAges.push(age);
        ranOut = true;
        balance = 0;
      }
    }
    if (keepBalances) balances[flows.length][path] = Math.max(0, balance);
    if (!ranOut) lasted++;
  }
  return { success: paths === 0 ? 0 : lasted / paths, balances, runsOutAges };
}

/** The chance the money lasts, for a retirement age. */
export function successAt(
  inputs: PlanInputs,
  changes: PlanChange[],
  draws: Float64Array[],
  retireAge: number,
  returns: Returns = returnsFor(inputs, draws),
) {
  return run({ ...inputs, retireAge }, changes, draws, false, returns).success;
}

/**
 * The earliest retirement age that works at least GOOD_ENOUGH of the time, by binary search: retiring later
 * means more years of saving and fewer of spending, so success only goes up with age.
 */
export function earliestWorkingAge(
  inputs: PlanInputs,
  changes: PlanChange[],
  draws: Float64Array[],
  returns: Returns = returnsFor(inputs, draws),
) {
  const works = (age: number) => successAt(inputs, changes, draws, age, returns) >= GOOD_ENOUGH;
  let low = inputs.age;
  let high = Math.min(LATEST_RETIREMENT, inputs.planToAge - 1);
  if (high < low) return null;
  if (!works(high)) return null;
  if (works(low)) return low;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (works(middle)) high = middle;
    else low = middle;
  }
  return high;
}

export function median(values: number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function fireNumber(inputs: PlanInputs, changes: PlanChange[] = []) {
  const atRetirement = yearFlows(inputs, changes).find(({ age }) => age === inputs.retireAge);
  const need = atRetirement ? -atRetirement.flow : inputs.annualSpending / (1 - inputs.withdrawalTax / 100);
  return Math.round(Math.max(0, need) / SAFE_WITHDRAWAL);
}

/** Runs one plan, with a scenario's changes on top of it when one is given. */
export function projectPlan(base: PlanInputs, draws: Float64Array[], scenario?: Scenario | null): PlanResult {
  const inputs = withScenario(base, scenario);
  const changes = scenario?.changes ?? [];
  const returns = returnsFor(inputs, draws);
  const outcome = run(inputs, changes, draws, true, returns);
  const points: AgePoint[] = outcome.balances.map((row, year) => {
    const sorted = Float64Array.from(row).sort();
    const round = (value: number) => Math.round(value);
    return {
      age: inputs.age + year,
      p10: round(percentile(sorted, 0.1)),
      p25: round(percentile(sorted, 0.25)),
      p50: round(percentile(sorted, 0.5)),
      p75: round(percentile(sorted, 0.75)),
      p90: round(percentile(sorted, 0.9)),
    };
  });
  const at = (age: number) => points.find(point => point.age === age)?.p50 ?? 0;
  return {
    retireAge: inputs.retireAge,
    success: outcome.success,
    earliestAge: earliestWorkingAge(inputs, changes, draws, returns),
    atRetirement: at(clamp(inputs.retireAge, inputs.age, inputs.planToAge)),
    atEnd: points[points.length - 1]?.p50 ?? 0,
    runsOutAge: median(outcome.runsOutAges),
    fireNumber: fireNumber(inputs, changes),
    points,
  };
}

/** The plan's inputs: the user's figures where they gave them, YNAB's otherwise. */
export function planInputs(
  settings: PlannerSettings,
  fromYnab: { startingBalance: number; monthlySaving: number; annualSpending: number },
  today = new Date(),
): PlanInputs | null {
  if (settings.birthYear === null) return null;
  const age = clamp(today.getFullYear() - settings.birthYear, 15, 100);
  const planToAge = clamp(Math.max(settings.planToAge, age + 1), 50, 110);
  return {
    age,
    retireAge: clamp(settings.retireAge, 18, 100),
    planToAge,
    startingBalance: settings.startingBalance ?? fromYnab.startingBalance,
    monthlySaving: settings.monthlySaving ?? fromYnab.monthlySaving,
    annualSpending: settings.annualSpending ?? fromYnab.annualSpending,
    returnRate: settings.returnRate,
    volatility: clamp(settings.volatility, 0, 40),
    withdrawalTax: clamp(settings.withdrawalTax, 0, 60),
    cpp: settings.cpp,
    oas: settings.oas,
  };
}

/** The scenario templates offered when adding one, built around the plan's own ages and figures. */
export function scenarioPreset(
  kind: 'payCut' | 'purchase' | 'retireEarly' | 'lowReturns' | 'blank',
  inputs: PlanInputs,
): Omit<Scenario, 'id'> {
  const later = Math.min(inputs.age + 5, inputs.retireAge - 1);
  switch (kind) {
    case 'payCut':
      return {
        name: 'Pay cut',
        on: true,
        changes: [
          {
            kind: 'saving',
            amount: -Math.round(Math.max(500, inputs.monthlySaving * 0.3) / 50) * 50,
            fromAge: inputs.age,
            toAge: null,
          },
        ],
      };
    case 'purchase':
      return {
        name: 'Big purchase',
        on: true,
        changes: [{ kind: 'cost', amount: 50000, fromAge: Math.max(inputs.age, later), toAge: null }],
      };
    case 'retireEarly':
      return {
        name: 'Retire five years earlier',
        on: true,
        changes: [
          {
            kind: 'retireAge',
            amount: Math.max(inputs.age, inputs.retireAge - 5),
            fromAge: inputs.age,
            toAge: null,
          },
        ],
      };
    case 'lowReturns':
      return {
        name: 'Lower returns',
        on: true,
        changes: [
          {
            kind: 'returnRate',
            amount: Math.max(0, inputs.returnRate - 2),
            fromAge: inputs.age,
            toAge: null,
          },
        ],
      };
    default:
      return { name: 'New scenario', on: true, changes: [] };
  }
}

/** How many finished months the YNAB figures average over. */
export const YNAB_MONTHS = 12;

/**
 * The planner's starting figures from the stats data: what the investment and registered accounts (and cash,
 * when asked) hold today, and the average monthly saving and yearly spending over the last finished months.
 * Saving is income less spending, the same as the savings rate on the Stats page.
 */
export function ynabFigures(
  data: Pick<StatsData, 'accounts' | 'months'>,
  groups: Record<string, AccountGroup>,
  includeCash: boolean,
  today = new Date(),
) {
  const counted = (group: AccountGroup | undefined) =>
    group === 'investments' || group === 'registered' || (includeCash && group === 'cash');
  const startingBalance = data.accounts
    .filter(account => !account.closed && counted(groups[account.id]))
    .reduce((total, account) => total + account.balance, 0);
  const recent = fullMonths(data.months, today).slice(-YNAB_MONTHS);
  const months = recent.length;
  const income = recent.reduce((total, month) => total + month.income, 0);
  const spending = recent.reduce((total, month) => total + totalSpending(month), 0);
  const round = (value: number) => Math.round(value);
  return {
    startingBalance: round(startingBalance),
    monthlySaving: months === 0 ? 0 : round((income - spending) / months),
    annualSpending: months === 0 ? 0 : round((spending / months) * 12),
    months,
  };
}
