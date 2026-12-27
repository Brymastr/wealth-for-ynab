import { seededRandom } from '@/api/random';
import type { CashFlowData, CashFlowTransaction } from '@/types';

/**
 * The cash flow forecast.
 *
 * It works from whole months of the user's own history. Each simulated future month is one real past month
 * picked at random: more recent months are picked more often, and now and then it picks the same month of the
 * year (a March bonus, a December of gifts). Running a few thousand of those futures gives a spread of
 * possible cash balances, and the cone shows where the middle 50% and 90% of them land.
 */

/** Full months needed before there's any forecast. */
export const MIN_MONTHS = 3;
/** Full months it takes for the cone to settle down (a year shows every season once). */
export const FULL_MONTHS = 12;
/** The most months of history used. */
export const MAX_MONTHS = 24;
/** How many futures are simulated. */
export const SIMULATIONS = 2000;
/** A past month this many months old is picked half as often as last month. */
const HALF_LIFE_MONTHS = 12;
/** How often a simulated month is the same month of the year, when history has one. */
const SAME_MONTH_CHANCE = 0.25;
/** A single transaction bigger than this many typical months of income is a one-off. */
const ONE_OFF_INCOME_MONTHS = 1.5;
/** ...and never smaller than this, so small plans don't flag every bill. */
const ONE_OFF_FLOOR = 2500;

export type Horizon = 3 | 6 | 12;
export const HORIZONS: Horizon[] = [3, 6, 12];

export interface MonthTotals {
  /** YYYY-MM */
  month: string;
  income: number;
  /** Negative: money out. */
  spending: number;
  /** Negative when money went to tracking accounts, positive when it came back. */
  saving: number;
  net: number;
}

/** The low to high spread of possible values at one point in time. */
export interface Spread {
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
}

export interface ForecastPoint extends Spread {
  /** YYYY-MM-DD: today for the first point, then the end of each month. */
  date: string;
  /** YYYY-MM */
  month: string;
}

export type HistoryStatus = 'not-enough' | 'short' | 'full';

export interface CashFlowForecast {
  status: HistoryStatus;
  /** Full months of history the forecast learned from, oldest first. */
  months: MonthTotals[];
  /** Big single transactions, and whether each is in the forecast. */
  oneOffs: (CashFlowTransaction & { included: boolean })[];
  oneOffThreshold: number;
  /** The cash balance at the end of each month of history, the last 12, then today. */
  history: { date: string; month: string; balance: number }[];
  /** Today, then each month end ahead. Empty when there isn't enough history. */
  balance: ForecastPoint[];
  /** Income in each full month ahead. */
  income: ForecastPoint[];
  /** The chance (0 to 1) that cash ends at least one month below zero. */
  chanceBelowZero: number;
  /** The first month where at least 5% of futures are below zero, if any. */
  firstRiskyMonth: string | null;
  /** Averages of the months learned from. */
  typical: { income: number; spending: number; saving: number; net: number };
}

const monthOf = (date: string) => date.substring(0, 7);

function addMonths(month: string, count: number) {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, m - 1 + count, 1));
  return date.toISOString().substring(0, 7);
}

function endOfMonth(month: string) {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m, 0)).toISOString().substring(0, 10);
}

const isoDay = (date: Date) =>
  new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).toISOString().substring(0, 10);

export function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The value below which `share` of the sorted values fall (linear between neighbours). */
export function percentile(sorted: ArrayLike<number>, share: number) {
  if (sorted.length === 0) return 0;
  const position = (sorted.length - 1) * share;
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

/** Sorts `values` in place (a typed array sorts by number) and reads off the percentiles. */
function spread(values: number[] | Float64Array): Spread {
  const sorted = values instanceof Float64Array ? values.sort() : [...values].sort((a, b) => a - b);
  const round = (value: number) => Math.round(value);
  return {
    p5: round(percentile(sorted, 0.05)),
    p25: round(percentile(sorted, 0.25)),
    p50: round(percentile(sorted, 0.5)),
    p75: round(percentile(sorted, 0.75)),
    p95: round(percentile(sorted, 0.95)),
  };
}

/**
 * The full months of history, up to last month. This month isn't finished, so it's left out. When the data
 * starts later than `since`, the plan is newer than two years, and its first month is left out unless the
 * plan's first transaction is in that month's first week.
 */
export function fullMonths(data: CashFlowData, today: Date): string[] {
  const thisMonth = monthOf(isoDay(today));
  const first = data.transactions[0]?.date;
  if (first === undefined) return [];
  // a plan that starts after the window's first day: its first month counts only if it starts in the first week
  let start = monthOf(data.since);
  if (monthOf(first) > start) {
    start = Number(first.substring(8)) <= 7 ? monthOf(first) : addMonths(monthOf(first), 1);
  }
  if (start < addMonths(thisMonth, -MAX_MONTHS)) start = addMonths(thisMonth, -MAX_MONTHS);
  const months: string[] = [];
  for (let month = start; month < thisMonth; month = addMonths(month, 1)) months.push(month);
  return months;
}

export function totalsByMonth(transactions: CashFlowTransaction[], months: string[]): MonthTotals[] {
  const totals = new Map(
    months.map(month => [month, { month, income: 0, spending: 0, saving: 0, net: 0 } as MonthTotals]),
  );
  for (const transaction of transactions) {
    const total = totals.get(monthOf(transaction.date));
    if (total === undefined) continue;
    total[transaction.kind] += transaction.amount;
    total.net += transaction.amount;
  }
  const cents = (value: number) => Math.round(value * 100) / 100;
  return [...totals.values()].map(total => ({
    month: total.month,
    income: cents(total.income),
    spending: cents(total.spending),
    saving: cents(total.saving),
    net: cents(total.net),
  }));
}

/** How big a single transaction has to be to count as a one-off. */
export function oneOffThreshold(months: MonthTotals[]) {
  return Math.max(
    ONE_OFF_FLOOR,
    Math.round(median(months.map(({ income }) => income)) * ONE_OFF_INCOME_MONTHS),
  );
}

export function historyStatus(monthCount: number): HistoryStatus {
  if (monthCount < MIN_MONTHS) return 'not-enough';
  if (monthCount < FULL_MONTHS) return 'short';
  return 'full';
}

export interface ForecastOptions {
  horizon: Horizon;
  /** One-offs the user chose to keep in the forecast. */
  includedOneOffIds?: string[];
  today?: Date;
  seed?: number;
  simulations?: number;
}

export function forecastCashFlow(data: CashFlowData, options: ForecastOptions): CashFlowForecast {
  const today = options.today ?? new Date();
  const included = new Set(options.includedOneOffIds ?? []);
  const random = seededRandom(options.seed ?? 1);
  const simulations = options.simulations ?? SIMULATIONS;

  const monthList = fullMonths(data, today);
  const allTotals = totalsByMonth(data.transactions, monthList);
  const threshold = oneOffThreshold(allTotals);

  const inWindow = new Set(monthList);
  const oneOffs = data.transactions
    .filter(transaction => inWindow.has(monthOf(transaction.date)))
    .filter(transaction => Math.abs(transaction.amount) >= threshold)
    .map(transaction => ({ ...transaction, included: included.has(transaction.id) }));
  const leftOut = new Set(oneOffs.filter(({ included }) => !included).map(({ id }) => id));
  const months = totalsByMonth(
    data.transactions.filter(({ id }) => !leftOut.has(id)),
    monthList,
  );

  const history = balanceHistory(data, today);
  const status = historyStatus(months.length);
  const average = (values: number[]) =>
    values.length === 0 ? 0 : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  const typical = {
    income: average(months.map(({ income }) => income)),
    spending: average(months.map(({ spending }) => spending)),
    saving: average(months.map(({ saving }) => saving)),
    net: average(months.map(({ net }) => net)),
  };

  const empty = { status, months, oneOffs, oneOffThreshold: threshold, history, typical };
  if (status === 'not-enough') {
    return { ...empty, balance: [], income: [], chanceBelowZero: 0, firstRiskyMonth: null };
  }

  // recent months count for more
  const weights = months.map((_, i) => Math.pow(0.5, (months.length - 1 - i) / HALF_LIFE_MONTHS));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const pick = () => {
    let target = random() * totalWeight;
    for (let i = 0; i < months.length; i++) {
      target -= weights[i];
      if (target < 0) return months[i];
    }
    return months[months.length - 1];
  };
  const byCalendarMonth = new Map<string, MonthTotals[]>();
  for (const month of months) {
    const key = month.month.substring(5);
    byCalendarMonth.set(key, [...(byCalendarMonth.get(key) ?? []), month]);
  }
  const sample = (month: string) => {
    const same = byCalendarMonth.get(month.substring(5));
    if (same !== undefined && random() < SAME_MONTH_CHANCE) return same[Math.floor(random() * same.length)];
    return pick();
  };

  // this month is part done: only what's left of it is simulated
  const todayIso = isoDay(today);
  const thisMonth = monthOf(todayIso);
  const daysInMonth = Number(endOfMonth(thisMonth).substring(8));
  const restOfMonth = (daysInMonth - Number(todayIso.substring(8))) / daysInMonth;

  const futureMonths = [
    thisMonth,
    ...(options.horizon > 0 ? range(options.horizon).map(i => addMonths(thisMonth, i + 1)) : []),
  ];
  // one fixed-size typed array per month: about half the memory of growing arrays of numbers, and each sorts in
  // place, once, for both the cone and the risky-month check
  const balances = futureMonths.map(() => new Float64Array(simulations));
  const incomes = futureMonths.slice(1).map(() => new Float64Array(simulations));
  let belowZero = 0;

  for (let run = 0; run < simulations; run++) {
    let balance = data.cashBalance;
    let dipped = false;
    futureMonths.forEach((month, i) => {
      const drawn = sample(month);
      const share = i === 0 ? restOfMonth : 1;
      balance += drawn.net * share;
      balances[i][run] = balance;
      if (i > 0) incomes[i - 1][run] = drawn.income;
      if (balance < 0) dipped = true;
    });
    if (dipped) belowZero++;
  }

  const balance: ForecastPoint[] = [
    { date: todayIso, month: thisMonth, ...flat(data.cashBalance) },
    ...futureMonths.map((month, i) => ({ date: endOfMonth(month), month, ...spread(balances[i]) })),
  ];
  // the end of this month is only days away when today is late in the month; drop it then so the chart doesn't
  // show two points almost on top of each other
  if (restOfMonth < 0.2) balance.splice(1, 1);

  const income = futureMonths
    .slice(1)
    .map((month, i) => ({ date: endOfMonth(month), month, ...spread(incomes[i]) }));

  // spread() above has sorted every month's balances
  const risky = futureMonths.find((_, i) => percentile(balances[i], 0.05) < 0);

  return {
    ...empty,
    balance,
    income,
    chanceBelowZero: belowZero / simulations,
    firstRiskyMonth: risky ?? null,
  };
}

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

const flat = (value: number): Spread => {
  const rounded = Math.round(value);
  return { p5: rounded, p25: rounded, p50: rounded, p75: rounded, p95: rounded };
};

/**
 * The cash balance at the end of each of the last 12 months, worked back from today's balance. Every
 * transaction counts here, one-offs too, because this is what really happened.
 */
export function balanceHistory(data: CashFlowData, today: Date) {
  const todayIso = isoDay(today);
  const thisMonth = monthOf(todayIso);
  // no further back than the month before the plan's first transaction, when the plan is newer than the window
  const firstMonth = monthOf(data.transactions[0]?.date ?? data.since);
  const sinceMonth = addMonths(
    firstMonth > monthOf(data.since) ? firstMonth : monthOf(data.since),
    firstMonth > monthOf(data.since) ? -1 : 0,
  );
  const points: { date: string; month: string; balance: number }[] = [
    { date: todayIso, month: thisMonth, balance: Math.round(data.cashBalance) },
  ];
  let balance = data.cashBalance;
  // transactions after today (scheduled ones YNAB already entered) don't count
  const sorted = data.transactions.filter(({ date }) => date <= todayIso);
  let index = sorted.length - 1;
  for (let back = 0; back < 12; back++) {
    const month = addMonths(thisMonth, -back);
    const previous = addMonths(month, -1);
    if (previous < sinceMonth) break;
    while (index >= 0 && monthOf(sorted[index].date) >= month) {
      balance -= sorted[index].amount;
      index--;
    }
    points.unshift({ date: endOfMonth(previous), month: previous, balance: Math.round(balance) });
  }
  return points;
}
