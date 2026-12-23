import type {
  Cadence,
  ClassifiedIncome,
  IncomeKind,
  IncomeSource,
  IncomeSummary,
  IncomeTransaction,
  IncomeYear,
} from '@/types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Fewest deposits from one payee before it can count as recurring income. */
export const MIN_DEPOSITS = 3;

/** Share of gaps between deposits that must fit a cadence for it to be picked. */
const CADENCE_FIT = 0.6;

/** How many days a deposit can be away from its expected payday (weekends, holidays, bank delays). */
const PAYDAY_TOLERANCE: Record<Cadence, number> = {
  weekly: 1,
  biweekly: 3,
  semimonthly: 3,
  monthly: 3,
};

/** Largest distance, in days, that one deposit adds when fitting a schedule. */
const OUTLIER_CAP = 5;

// ---------- dates as whole days ----------

export function toDayNumber(date: string): number {
  return Math.round(Date.parse(`${date.substring(0, 10)}T00:00:00Z`) / DAY_MS);
}

export function fromDayNumber(day: number): string {
  return new Date(day * DAY_MS).toISOString().substring(0, 10);
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function average(values: number[]) {
  if (values.length === 0) return null;
  return round2(values.reduce((a, c) => a + c, 0) / values.length);
}

// ---------- memo tags ----------

export type MemoTag = 'espp' | 'rsu' | 'bonus';

/**
 * Read a memo tag. The words ESPP, RSU or Bonus anywhere in the memo, in any case, mark the deposit.
 * When a memo has more than one, the first one wins.
 */
export function memoTag(memo: string | null | undefined): MemoTag | null {
  if (!memo) return null;
  const match = memo.match(/\b(espp|rsu|bonus)\b/i);
  return match ? (match[1].toLowerCase() as MemoTag) : null;
}

// ---------- cadence ----------

function share(gaps: number[], min: number, max: number) {
  return gaps.filter(gap => gap >= min && gap <= max).length / gaps.length;
}

/** Work out how often deposits arrive from the gaps between their dates. */
export function detectCadence(dates: string[]): Cadence | null {
  const days = [...new Set(dates.map(toDayNumber))].sort((a, b) => a - b);
  if (days.length < MIN_DEPOSITS) return null;

  const gaps = days.slice(1).map((day, i) => day - days[i]);

  if (share(gaps, 6, 8) >= CADENCE_FIT) return 'weekly';
  if (share(gaps, 11, 19) >= CADENCE_FIT) {
    // every two weeks and twice a month both have gaps of about two weeks:
    // pick whichever schedule the deposits sit closer to
    const biweekly = periodicSchedule('biweekly', days).deviation;
    const semimonthly = monthlySchedule('semimonthly', days).deviation;
    return semimonthly < biweekly ? 'semimonthly' : 'biweekly';
  }
  if (share(gaps, 26, 35) >= CADENCE_FIT) return 'monthly';

  // fall back to the typical gap, which copes with a few off-schedule deposits mixed in
  const typical = median(gaps);
  if (typical >= 6 && typical <= 8) return 'weekly';
  if (typical >= 13 && typical <= 15) return 'biweekly';
  if (typical >= 26 && typical <= 35) return 'monthly';
  return null;
}

// ---------- expected paydays ----------

interface Schedule {
  cadence: Cadence;
  /** Average number of days the deposits sit away from their nearest expected payday. */
  deviation: number;
  /** Expected payday nearest to a date, or null when the date isn't close to one. */
  paydayFor(date: string): string | null;
}

function circularDistance(value: number, period: number) {
  const mod = ((value % period) + period) % period;
  return Math.min(mod, period - mod);
}

/** Weekly and biweekly pay: paydays are a fixed number of days apart. */
function periodicSchedule(cadence: 'weekly' | 'biweekly', days: number[]): Schedule {
  const period = cadence === 'weekly' ? 7 : 14;
  const tolerance = PAYDAY_TOLERANCE[cadence];

  // the phase (day within the period) that the deposits sit closest to,
  // capping each distance so a few off-schedule deposits don't pull it around
  let bestPhase = 0;
  let bestCost = Infinity;
  for (let phase = 0; phase < period; phase++) {
    const cost = days.reduce((a, day) => a + Math.min(circularDistance(day - phase, period), OUTLIER_CAP), 0);
    if (cost < bestCost) {
      bestCost = cost;
      bestPhase = phase;
    }
  }

  return {
    cadence,
    deviation: days.length ? bestCost / days.length : 0,
    paydayFor(date: string) {
      const day = toDayNumber(date);
      if (circularDistance(day - bestPhase, period) > tolerance) return null;
      const payday = bestPhase + Math.round((day - bestPhase) / period) * period;
      return fromDayNumber(payday);
    },
  };
}

function daysInMonthOf(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/** The date in a month for a day of the month, using the last day when the month is short. */
function dayInMonth(year: number, monthIndex: number, dayOfMonth: number) {
  const day = Math.min(dayOfMonth, daysInMonthOf(year, monthIndex));
  return Math.round(Date.UTC(year, monthIndex, day) / DAY_MS);
}

/** Nearest date to `day` that falls on `dayOfMonth`, looking in the month before, of and after. */
function nearestDayOfMonth(day: number, dayOfMonth: number) {
  const date = new Date(day * DAY_MS);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const candidates = [-1, 0, 1].map(offset => dayInMonth(year, month + offset, dayOfMonth));
  return candidates.reduce((best, c) => (Math.abs(c - day) < Math.abs(best - day) ? c : best));
}

/** Monthly and semi-monthly pay: paydays fall on the same day(s) of the month. */
function monthlySchedule(cadence: 'semimonthly' | 'monthly', days: number[]): Schedule {
  const tolerance = PAYDAY_TOLERANCE[cadence];

  const distanceTo = (day: number, targets: number[]) =>
    Math.min(...targets.map(target => Math.abs(nearestDayOfMonth(day, target) - day)));

  const cost = (targets: number[]) =>
    days.reduce((a, day) => a + Math.min(distanceTo(day, targets), OUTLIER_CAP), 0);

  // the day (or pair of days) of the month that the deposits sit closest to
  let targets: number[] = [1];
  let bestCost = Infinity;
  const pairs: number[][] = [];
  if (cadence === 'monthly') for (let d = 1; d <= 31; d++) pairs.push([d]);
  else for (let a = 1; a <= 15; a++) for (let b = 16; b <= 31; b++) pairs.push([a, b]);
  for (const pair of pairs) {
    const c = cost(pair);
    if (c < bestCost) {
      bestCost = c;
      targets = pair;
    }
  }

  return {
    cadence,
    deviation: days.length ? bestCost / days.length : 0,
    paydayFor(date: string) {
      const day = toDayNumber(date);
      const nearest = targets
        .map(target => nearestDayOfMonth(day, target))
        .reduce((a, b) => (Math.abs(a - day) <= Math.abs(b - day) ? a : b));
      return Math.abs(nearest - day) <= tolerance ? fromDayNumber(nearest) : null;
    },
  };
}

function createSchedule(cadence: Cadence, dates: string[]): Schedule {
  const days = dates.map(toDayNumber);
  if (cadence === 'weekly' || cadence === 'biweekly') return periodicSchedule(cadence, days);
  return monthlySchedule(cadence, days);
}

// ---------- sources ----------

function groupByPayee(transactions: IncomeTransaction[]) {
  const groups = new Map<string, IncomeTransaction[]>();
  for (const transaction of transactions) {
    if (!transaction.payeeId) continue;
    const group = groups.get(transaction.payeeId) ?? [];
    group.push(transaction);
    groups.set(transaction.payeeId, group);
  }
  return groups;
}

/** Dates used to find a payee's schedule: bonuses are left out, since they land whenever. */
function scheduleDates(transactions: IncomeTransaction[]) {
  return transactions.filter(({ memo }) => memoTag(memo) !== 'bonus').map(({ date }) => date);
}

/** Payees that pay on a steady schedule, biggest total first. */
export function detectIncomeSources(transactions: IncomeTransaction[]): IncomeSource[] {
  const sources: IncomeSource[] = [];

  for (const [payeeId, group] of groupByPayee(transactions)) {
    if (group.length < MIN_DEPOSITS) continue;

    const cadence = detectCadence(scheduleDates(group));
    if (cadence === null) continue;

    const dates = group.map(({ date }) => date).sort();
    sources.push({
      payeeId,
      payeeName: group[0].payeeName ?? 'Unknown payee',
      cadence,
      deposits: group.length,
      total: round2(group.reduce((a, { amount }) => a + amount, 0)),
      firstDate: dates[0],
      lastDate: dates[dates.length - 1],
    });
  }

  return sources.sort((a, b) => b.total - a.total);
}

// ---------- classification ----------

const TAG_KIND: Record<MemoTag, IncomeKind> = { espp: 'espp', rsu: 'rsu', bonus: 'bonus' };

/**
 * Label each deposit from one source.
 * A memo tag decides first. Untagged deposits on an expected payday are regular, and the rest are extra.
 * If two untagged deposits share one payday, the bigger one is the paycheque and the other is extra.
 */
export function classifyIncome(transactions: IncomeTransaction[], source: IncomeSource): ClassifiedIncome[] {
  const deposits = transactions
    .filter(({ payeeId }) => payeeId === source.payeeId)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const schedule = createSchedule(source.cadence, scheduleDates(deposits));

  const classified: ClassifiedIncome[] = deposits.map(deposit => {
    const tag = memoTag(deposit.memo);
    const payday = schedule.paydayFor(deposit.date);
    let kind: IncomeKind;
    if (tag !== null) kind = TAG_KIND[tag];
    else kind = payday !== null ? 'regular' : 'extra';
    return { ...deposit, kind, payday };
  });

  const regularByPayday = new Map<string, ClassifiedIncome>();
  for (const deposit of classified) {
    if (deposit.kind !== 'regular' || deposit.payday === null) continue;
    const existing = regularByPayday.get(deposit.payday);
    if (existing === undefined) {
      regularByPayday.set(deposit.payday, deposit);
    } else if (deposit.amount > existing.amount) {
      existing.kind = 'extra';
      regularByPayday.set(deposit.payday, deposit);
    } else {
      deposit.kind = 'extra';
    }
  }

  return classified;
}

// ---------- summary ----------

export function isRegularPay(kind: IncomeKind) {
  return kind === 'regular' || kind === 'espp' || kind === 'rsu';
}

function summarizeYear(
  year: number,
  deposits: ClassifiedIncome[],
  primaryPayeeId: string | null,
): IncomeYear {
  const sum = (kinds: IncomeKind[]) =>
    round2(deposits.filter(({ kind }) => kinds.includes(kind)).reduce((a, { amount }) => a + amount, 0));

  // paycheque counts and averages only make sense for one payer at a time
  const paycheques =
    primaryPayeeId === null ? deposits : deposits.filter(({ payeeId }) => payeeId === primaryPayeeId);

  const regular = sum(['regular', 'espp', 'rsu']);
  const bonus = sum(['bonus']);
  const extra = sum(['extra']);

  return {
    year,
    regular,
    bonus,
    extra,
    total: round2(regular + bonus + extra),
    paycheques: paycheques.filter(({ kind }) => isRegularPay(kind)).length,
    averageRegular: average(paycheques.filter(({ kind }) => kind === 'regular').map(({ amount }) => amount)),
  };
}

/**
 * Totals cover every deposit passed in. Paycheque counts, averages, the latest paycheque and the paycheque line
 * come from `primaryPayeeId` alone when it's given, since averaging two employers' cheques together means little.
 */
export function summarizeIncome(
  deposits: ClassifiedIncome[],
  today = new Date(),
  primaryPayeeId: string | null = null,
): IncomeSummary {
  const sorted = [...deposits].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const primary =
    primaryPayeeId === null ? sorted : sorted.filter(({ payeeId }) => payeeId === primaryPayeeId);

  const byYear = new Map<number, ClassifiedIncome[]>();
  for (const deposit of sorted) {
    const year = parseInt(deposit.date.substring(0, 4));
    byYear.set(year, [...(byYear.get(year) ?? []), deposit]);
  }

  const years = [...byYear.entries()]
    .map(([year, group]) => summarizeYear(year, group, primaryPayeeId))
    .sort((a, b) => a.year - b.year);

  const currentYear = today.getFullYear();
  const thisYear = years.find(({ year }) => year === currentYear);
  const firstYear = years.find(({ averageRegular }) => averageRegular !== null) ?? null;

  return {
    allTime: round2(sorted.reduce((a, { amount }) => a + amount, 0)),
    thisYear: thisYear?.total ?? 0,
    latest: [...primary].reverse().find(({ kind }) => isRegularPay(kind)) ?? null,
    averageRegularThisYear: thisYear?.averageRegular ?? null,
    firstYear,
    years,
    regularPay: primary.filter(({ kind }) => isRegularPay(kind)),
  };
}
