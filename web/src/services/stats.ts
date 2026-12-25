import { guessRoomType } from '@/services/room';
import { isRegularPay } from '@/services/income';
import type { ClassifiedIncome, RoomType } from '@/types';
import type { AccountGroup, Cpi, StatsAccount, StatsCategory, StatsMonth, StatsSettings } from '@/statsTypes';

// Pure calculations for the stats page. Every function takes the monthly totals from the stats endpoint and
// returns plain numbers, so each one can be tested on its own.

export const emptyStatsSettings = (): StatsSettings => ({ accountGroups: {}, debts: {}, extraPayment: 0 });

const round = (value: number) => Math.round(value * 100) / 100;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const mean = (values: number[]) => (values.length === 0 ? 0 : sum(values) / values.length);

/** YYYY-MM for a date, in the browser's time zone. */
export function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** The months before this one. The current month is still going, so averages leave it out. */
export function fullMonths(months: StatsMonth[], today = new Date()) {
  const current = monthKey(today);
  return months.filter(({ month }) => month < current);
}

export const totalSpending = (month: StatsMonth) => sum(Object.values(month.spending));

// ---------- account groups ----------

export const ACCOUNT_GROUPS: AccountGroup[] = [
  'cash',
  'investments',
  'registered',
  'property',
  'debt',
  'exclude',
];

export const groupLabel: Record<AccountGroup, string> = {
  cash: 'Cash',
  investments: 'Investments',
  registered: 'Registered',
  property: 'Property',
  debt: 'Debt',
  exclude: 'Leave out',
};

export const DEBT_TYPES = [
  'creditCard',
  'lineOfCredit',
  'mortgage',
  'autoLoan',
  'studentLoan',
  'personalLoan',
  'medicalDebt',
  'otherDebt',
  'otherLiability',
];

const CASH_TYPES = ['checking', 'savings', 'cash', 'payPal', 'merchantAccount'];
const PROPERTY_NAME =
  /\b(home|house|condo|property|real estate|land|cottage|cabin|car|truck|vehicle|van|boat)\b/i;

/** A best guess at an account's group from its YNAB type and name. */
export function guessGroup(account: Pick<StatsAccount, 'type' | 'name'>): AccountGroup {
  if (DEBT_TYPES.includes(account.type)) return 'debt';
  if (guessRoomType(account) !== 'none') return 'registered';
  if (CASH_TYPES.includes(account.type)) return 'cash';
  if (PROPERTY_NAME.test(account.name)) return 'property';
  return 'investments';
}

/**
 * Each account's group: the user's pick, then the contribution room page's account types (a TFSA there is
 * registered here), then a guess.
 */
export function accountGroups(
  accounts: StatsAccount[],
  settings: StatsSettings,
  roomTypes: Record<string, RoomType | 'none'> = {},
): Record<string, AccountGroup> {
  const groups: Record<string, AccountGroup> = {};
  for (const account of accounts) {
    const picked = settings.accountGroups[account.id];
    const room = roomTypes[account.id];
    if (picked) groups[account.id] = picked;
    else if (room && room !== 'none' && !DEBT_TYPES.includes(account.type)) groups[account.id] = 'registered';
    else groups[account.id] = guessGroup(account);
  }
  return groups;
}

// ---------- 1. savings rate ----------

export interface SavingsMonth {
  month: string;
  income: number;
  spending: number;
  /** Income minus spending. */
  kept: number;
  /** Share of income kept, or null in a month with no income. */
  rate: number | null;
  /** Share kept over the 12 months ending this month, once there are 12 to look at. */
  rolling: number | null;
}

/** Share of income kept over a run of months: (income - spending) / income, or null with no income. */
export function savingsRateOf(months: StatsMonth[]) {
  const income = sum(months.map(({ income }) => income));
  if (income <= 0) return null;
  return (income - sum(months.map(totalSpending))) / income;
}

export function savingsRates(months: StatsMonth[]): SavingsMonth[] {
  return months.map((month, i) => {
    const spending = round(totalSpending(month));
    const income = month.income;
    return {
      month: month.month,
      income,
      spending,
      kept: round(income - spending),
      rate: income > 0 ? (income - spending) / income : null,
      rolling: i >= 11 ? savingsRateOf(months.slice(i - 11, i + 1)) : null,
    };
  });
}

export interface SavingsSummary {
  last12: number | null;
  /** How many months last12 covers (fewer than 12 in a young plan). */
  last12Months: number;
  thisYear: number | null;
  allTime: number | null;
  /** The same 12 months a year earlier, to show the trend. */
  yearBefore: number | null;
}

export function savingsSummary(months: StatsMonth[], today = new Date()): SavingsSummary {
  const full = fullMonths(months, today);
  const last12 = full.slice(-12);
  const yearBefore = full.length >= 24 ? full.slice(-24, -12) : [];
  const year = String(today.getFullYear());
  return {
    last12: savingsRateOf(last12),
    last12Months: last12.length,
    thisYear: savingsRateOf(months.filter(({ month }) => month.startsWith(year))),
    allTime: savingsRateOf(full),
    yearBefore: yearBefore.length > 0 ? savingsRateOf(yearBefore) : null,
  };
}

// ---------- 2. net worth breakdown ----------

export type BreakdownGroup = Exclude<AccountGroup, 'exclude'>;
export const BREAKDOWN_GROUPS: BreakdownGroup[] = ['cash', 'investments', 'registered', 'property', 'debt'];

export interface BreakdownMonth extends Record<BreakdownGroup, number> {
  month: string;
  total: number;
}

export function netWorthBreakdown(
  months: StatsMonth[],
  groups: Record<string, AccountGroup>,
): BreakdownMonth[] {
  return months.map(({ month, balances }) => {
    const row: BreakdownMonth = {
      month,
      cash: 0,
      investments: 0,
      registered: 0,
      property: 0,
      debt: 0,
      total: 0,
    };
    for (const [accountId, balance] of Object.entries(balances)) {
      const group = groups[accountId] ?? 'investments';
      if (group === 'exclude') continue;
      row[group] += balance;
      row.total += balance;
    }
    for (const key of [...BREAKDOWN_GROUPS, 'total'] as const) row[key] = round(row[key]);
    return row;
  });
}

/** Net worth at the end of each month, leaving out excluded accounts. */
export function monthlyNetWorth(months: StatsMonth[], groups: Record<string, AccountGroup>) {
  return netWorthBreakdown(months, groups).map(({ month, total }) => ({ month, worth: total }));
}

// ---------- 3. spending trends ----------

export const RECENT_MONTHS = 3;
export const BASELINE_MONTHS = 12;
/** A category is creeping up when its recent average is this much above its usual... */
export const CREEP_SHARE = 0.15;
/** ...and at least this many dollars a month more. */
export const CREEP_DOLLARS = 20;

export interface CategoryTrend {
  id: string;
  name: string;
  groupName: string;
  /** Average monthly spending over the last 3 full months. */
  recent: number;
  /** Average monthly spending over the 12 full months before those. */
  usual: number;
  change: number;
  /** change / usual, or null when there was no usual spending. */
  changeShare: number | null;
  creeping: boolean;
}

export interface TrendsResult {
  trends: CategoryTrend[];
  recentMonths: string[];
  baselineMonths: string[];
}

export function categoryTrends(
  months: StatsMonth[],
  categories: StatsCategory[],
  today = new Date(),
): TrendsResult | null {
  const full = fullMonths(months, today);
  const recentMonths = full.slice(-RECENT_MONTHS);
  const baselineMonths = full.slice(-(RECENT_MONTHS + BASELINE_MONTHS), -RECENT_MONTHS);
  // three months of history is the least that gives a usual to compare against
  if (recentMonths.length < RECENT_MONTHS || baselineMonths.length < 3) return null;

  const names = new Map(categories.map(category => [category.id, category]));
  const ids = new Set([...recentMonths, ...baselineMonths].flatMap(({ spending }) => Object.keys(spending)));

  const trends: CategoryTrend[] = [];
  for (const id of ids) {
    const recent = mean(recentMonths.map(({ spending }) => spending[id] ?? 0));
    const usual = mean(baselineMonths.map(({ spending }) => spending[id] ?? 0));
    if (recent <= 0 && usual <= 0) continue;
    const category = names.get(id);
    const change = recent - usual;
    trends.push({
      id,
      name: category?.name ?? (id === 'uncategorized' ? 'Uncategorized' : 'Deleted category'),
      groupName: category?.groupName ?? '',
      recent: round(recent),
      usual: round(usual),
      change: round(change),
      changeShare: usual > 0 ? change / usual : null,
      creeping: change >= CREEP_DOLLARS && (usual <= 0 || recent >= usual * (1 + CREEP_SHARE)),
    });
  }
  trends.sort((a, b) => b.change - a.change);

  return {
    trends,
    recentMonths: recentMonths.map(({ month }) => month),
    baselineMonths: baselineMonths.map(({ month }) => month),
  };
}

/** One category's monthly spending over the last 24 full months, with its 12-month average. */
export function categorySeries(months: StatsMonth[], categoryId: string, today = new Date()) {
  const full = fullMonths(months, today);
  const values = full.map(({ spending }) => spending[categoryId] ?? 0);
  return full
    .map(({ month }, i) => ({
      month,
      spent: round(values[i]),
      average: i >= 11 ? round(mean(values.slice(i - 11, i + 1))) : null,
    }))
    .slice(-24);
}

// ---------- 4. year in review ----------

export interface ReviewCategory {
  id: string;
  name: string;
  spent: number;
  share: number;
}

export interface YearReview {
  year: number;
  /** True for the current year, which is reviewed up to last month. */
  soFar: boolean;
  /** The last month the review covers. */
  throughMonth: string;
  /** The month the starting net worth comes from (last December, or the plan's first month). */
  startMonth: string;
  startWorth: number;
  endWorth: number;
  change: number;
  changeShare: number | null;
  income: number;
  spending: number;
  savingsRate: number | null;
  topCategories: ReviewCategory[];
  /** The month net worth grew the most. */
  bestMonth: { month: string; change: number } | null;
  /** The month with the most spending. */
  biggestSpendingMonth: { month: string; spent: number } | null;
}

/** Years with at least one finished month, newest first. */
export function reviewYears(months: StatsMonth[], today = new Date()) {
  const years = new Set(fullMonths(months, today).map(({ month }) => Number(month.slice(0, 4))));
  return [...years].sort((a, b) => b - a);
}

/** In January last year's recap is the one people want; the rest of the year, this year's so far. */
export function defaultReviewYear(months: StatsMonth[], today = new Date()) {
  const years = reviewYears(months, today);
  const thisYear = today.getFullYear();
  if (today.getMonth() === 0 && years.includes(thisYear - 1)) return thisYear - 1;
  return years[0] ?? null;
}

export function yearInReview(
  months: StatsMonth[],
  groups: Record<string, AccountGroup>,
  categories: StatsCategory[],
  year: number,
  today = new Date(),
): YearReview | null {
  const full = fullMonths(months, today);
  const inYear = full.filter(({ month }) => month.startsWith(`${year}-`));
  if (inYear.length === 0) return null;

  const worth = new Map(monthlyNetWorth(full, groups).map(({ month, worth }) => [month, worth]));
  const before = `${year - 1}-12`;
  const startMonth = worth.has(before) ? before : inYear[0].month;
  const startWorth = worth.get(startMonth) ?? 0;
  const throughMonth = inYear[inYear.length - 1].month;
  const endWorth = worth.get(throughMonth) ?? 0;

  const names = new Map(categories.map(({ id, name }) => [id, name]));
  const byCategory = new Map<string, number>();
  for (const { spending } of inYear) {
    for (const [id, amount] of Object.entries(spending))
      byCategory.set(id, (byCategory.get(id) ?? 0) + amount);
  }
  const spending = sum(inYear.map(totalSpending));
  const topCategories = [...byCategory.entries()]
    .filter(([, spent]) => spent > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, spent]) => ({
      id,
      name: names.get(id) ?? (id === 'uncategorized' ? 'Uncategorized' : 'Deleted category'),
      spent: round(spent),
      share: spending > 0 ? spent / spending : 0,
    }));

  let bestMonth: YearReview['bestMonth'] = null;
  let previous = worth.get(before);
  for (const { month } of inYear) {
    const current = worth.get(month) ?? 0;
    if (previous !== undefined && (bestMonth === null || current - previous > bestMonth.change)) {
      bestMonth = { month, change: round(current - previous) };
    }
    previous = current;
  }

  let biggestSpendingMonth: YearReview['biggestSpendingMonth'] = null;
  for (const month of inYear) {
    const spent = totalSpending(month);
    if (biggestSpendingMonth === null || spent > biggestSpendingMonth.spent) {
      biggestSpendingMonth = { month: month.month, spent: round(spent) };
    }
  }

  const change = round(endWorth - startWorth);
  return {
    year,
    soFar: year === today.getFullYear(),
    throughMonth,
    startMonth,
    startWorth,
    endWorth,
    change,
    changeShare: startWorth > 0 ? change / startWorth : null,
    income: round(sum(inYear.map(({ income }) => income))),
    spending: round(spending),
    savingsRate: savingsRateOf(inYear),
    topCategories,
    bestMonth,
    biggestSpendingMonth,
  };
}

// ---------- 5. runway ----------

export const RUNWAY_MONTHS = 6;

export interface Runway {
  /** Today's balance of the accounts grouped as cash. */
  cash: number;
  /** Today's credit card and line of credit balances (negative when owing). */
  cards: number;
  /** Average monthly spending over the last 6 full months. */
  monthlySpending: number;
  /** cash / monthlySpending, or null when there's no spending to divide by. */
  months: number | null;
  /** (cash + cards) / monthlySpending: the runway after paying off the cards. */
  monthsAfterCards: number | null;
  /** Runway at the end of each full month, using the 6 months before it. */
  history: { month: string; months: number | null }[];
}

const CARD_TYPES = ['creditCard', 'lineOfCredit'];

export function runway(
  months: StatsMonth[],
  accounts: StatsAccount[],
  groups: Record<string, AccountGroup>,
  today = new Date(),
): Runway | null {
  const full = fullMonths(months, today);
  if (full.length === 0) return null;

  const open = accounts.filter(account => !account.closed);
  const cash = round(sum(open.filter(({ id }) => groups[id] === 'cash').map(({ balance }) => balance)));
  const cards = round(
    sum(open.filter(({ type }) => CARD_TYPES.includes(type)).map(({ balance }) => balance)),
  );
  const monthlySpending = round(mean(full.slice(-RUNWAY_MONTHS).map(totalSpending)));
  const divide = (value: number) => (monthlySpending > 0 ? value / monthlySpending : null);

  const cashIds = accounts.filter(({ id }) => groups[id] === 'cash').map(({ id }) => id);
  const history = full.map(({ month, balances }, i) => {
    const window = full.slice(Math.max(0, i - RUNWAY_MONTHS + 1), i + 1);
    const spending = mean(window.map(totalSpending));
    const balance = sum(cashIds.map(id => balances[id] ?? 0));
    return { month, months: window.length >= 3 && spending > 0 ? balance / spending : null };
  });

  return {
    cash,
    cards,
    monthlySpending,
    months: divide(cash),
    monthsAfterCards: divide(cash + cards),
    history,
  };
}

// ---------- 6. income stability ----------

export interface IncomeMonth {
  month: string;
  /** Regular paycheques. A paycheque with RSU tax righting counts its usual amount here. */
  base: number;
  /** Bonuses, RSU amounts and other extra deposits. */
  variable: number;
}

export interface IncomeStability {
  months: IncomeMonth[];
  /** Averages and spread over the last 12 full months. */
  averageBase: number;
  averageVariable: number;
  /** Standard deviation of base pay, month to month. */
  baseSpread: number;
  /** baseSpread / averageBase. Months with a third biweekly paycheque push this up. */
  baseVariation: number | null;
  /** How much one paycheque's base pay varies from the next (standard deviation over average). */
  paychequeVariation: number | null;
  /** The same for base plus variable. */
  totalVariation: number | null;
  variableShare: number | null;
  lowestBase: IncomeMonth | null;
  label: string;
}

function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function spread(values: number[]) {
  const average = mean(values);
  return Math.sqrt(mean(values.map(value => (value - average) ** 2)));
}

export function stabilityLabel(variation: number | null) {
  if (variation === null) return 'Not enough history';
  if (variation < 0.05) return 'Very steady';
  if (variation < 0.15) return 'Steady';
  if (variation < 0.3) return 'Uneven';
  return 'Very uneven';
}

export function incomeStability(deposits: ClassifiedIncome[], today = new Date()): IncomeStability | null {
  const current = monthKey(today);
  const done = deposits.filter(({ date }) => date.slice(0, 7) < current);
  if (done.length === 0) return null;

  // a paycheque with RSU tax righting added is a usual paycheque plus extra: split it at the usual amount
  const usual = median(done.filter(({ kind }) => kind === 'regular').map(({ amount }) => amount));

  const basePart = (deposit: ClassifiedIncome) => {
    if (deposit.kind === 'rsu' && usual > 0) return Math.min(deposit.amount, usual);
    return isRegularPay(deposit.kind) ? deposit.amount : 0;
  };

  const byMonth = new Map<string, IncomeMonth>();
  const first = done.map(({ date }) => date.slice(0, 7)).sort()[0];
  for (let [y, m] = first.split('-').map(Number); `${y}-${String(m).padStart(2, '0')}` < current;) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    byMonth.set(key, { month: key, base: 0, variable: 0 });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  for (const deposit of done) {
    const row = byMonth.get(deposit.date.slice(0, 7));
    if (!row) continue;
    const base = basePart(deposit);
    row.base += base;
    row.variable += deposit.amount - base;
  }

  const months = [...byMonth.values()].map(row => ({
    month: row.month,
    base: round(row.base),
    variable: round(row.variable),
  }));
  const window = months.slice(-12);
  const base = window.map(({ base }) => base);
  const totals = window.map(({ base, variable }) => base + variable);
  const averageBase = mean(base);
  const averageTotal = mean(totals);
  const baseSpread = spread(base);
  const baseVariation = window.length >= 3 && averageBase > 0 ? baseSpread / averageBase : null;
  const firstWindowMonth = window[0]?.month ?? current;
  const cheques = done
    .filter(deposit => isRegularPay(deposit.kind) && deposit.date.slice(0, 7) >= firstWindowMonth)
    .map(basePart);
  const paychequeVariation =
    cheques.length >= 3 && mean(cheques) > 0 ? spread(cheques) / mean(cheques) : null;

  return {
    months: months.slice(-24),
    averageBase: round(averageBase),
    averageVariable: round(mean(window.map(({ variable }) => variable))),
    baseSpread: round(baseSpread),
    baseVariation,
    paychequeVariation,
    totalVariation: window.length >= 3 && averageTotal > 0 ? spread(totals) / averageTotal : null,
    variableShare: averageTotal > 0 ? (averageTotal - averageBase) / averageTotal : null,
    lowestBase: window.length > 0 ? window.reduce((low, row) => (row.base < low.base ? row : low)) : null,
    label: stabilityLabel(paychequeVariation),
  };
}

// ---------- 7. inflation-adjusted net worth ----------

export interface RealWorthMonth {
  month: string;
  nominal: number;
  /** In dollars of the latest CPI month, or null before the CPI series starts. */
  real: number | null;
}

export interface RealWorth {
  months: RealWorthMonth[];
  /** The CPI month today's dollars are measured in. */
  baseMonth: string;
  /** Growth over the last 12 months, before and after inflation, as shares of the starting value. */
  nominalGrowth12: number | null;
  realGrowth12: number | null;
  /** Prices rose this much over those 12 months. */
  inflation12: number | null;
}

/** CPI for a month: that month's figure, or the latest one before it (CPI comes out a few weeks late). */
function cpiFor(observations: Cpi['observations'], month: string) {
  let value: number | null = null;
  for (const observation of observations) {
    if (observation.month > month) break;
    value = observation.value;
  }
  return value;
}

export function realNetWorth(worth: { month: string; worth: number }[], cpi: Cpi | null): RealWorth | null {
  if (!cpi || cpi.observations.length === 0 || worth.length === 0) return null;
  const latest = cpi.observations[cpi.observations.length - 1];

  const months = worth.map(({ month, worth: nominal }) => {
    const index = cpiFor(cpi.observations, month);
    return { month, nominal, real: index === null ? null : round((nominal * latest.value) / index) };
  });

  const last = months[months.length - 1];
  const yearAgo = months.length >= 13 ? months[months.length - 13] : null;
  const growth = (from: number | null | undefined, to: number | null | undefined) =>
    from && to !== null && to !== undefined && from > 0 ? (to - from) / from : null;
  const cpiNow = cpiFor(cpi.observations, last.month);
  const cpiThen = yearAgo ? cpiFor(cpi.observations, yearAgo.month) : null;

  return {
    months,
    baseMonth: latest.month,
    nominalGrowth12: growth(yearAgo?.nominal, last.nominal),
    realGrowth12: growth(yearAgo?.real, last.real),
    inflation12: cpiNow && cpiThen ? cpiNow / cpiThen - 1 : null,
  };
}
