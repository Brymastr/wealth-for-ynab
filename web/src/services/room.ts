import type {
  FhsaStart,
  MovementKind,
  RegisteredAccount,
  RegisteredData,
  RoomMovement,
  RoomSettings,
  RoomSummary,
  RoomType,
  RoomYear,
  RrspStart,
  TfsaStart,
} from '@/types';
import {
  FHSA_ANNUAL_LIMIT,
  FHSA_LIFETIME_LIMIT,
  FHSA_MAX_CARRY_FORWARD,
  RRSP_EARNED_INCOME_RATE,
  RRSP_EXCESS_BUFFER,
  RRSP_FIRST_DAYS,
  TFSA_FIRST_YEAR,
  rrspLimit,
  tfsaLimit,
} from './limits';

export const ROOM_TYPES: RoomType[] = ['tfsa', 'rrsp', 'fhsa'];

export const roomTypeLabel: Record<RoomType, string> = { tfsa: 'TFSA', rrsp: 'RRSP', fhsa: 'FHSA' };

export const emptyRoomSettings = (): RoomSettings => ({
  accountTypes: {},
  tfsa: null,
  rrsp: null,
  fhsa: null,
});

const money = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  currencyDisplay: 'narrowSymbol',
  maximumFractionDigits: 0,
});
const dollars = (value: number) => money.format(Math.round(value));

/** A guess at an account's type from its YNAB name, for accounts the user hasn't picked a type for. */
export function guessRoomType(account: Pick<RegisteredAccount, 'name'>): RoomType | 'none' {
  const name = account.name;
  if (/\bFHSA\b|first[\s-]home/i.test(name)) return 'fhsa';
  if (/\bTFSA\b|tax[\s-]free/i.test(name)) return 'tfsa';
  if (/\b(RRSP|RSP|SRRSP)\b|retirement savings/i.test(name)) return 'rrsp';
  return 'none';
}

/** Every account's type: the user's pick where there is one, otherwise the guess from its name. */
export function accountRoomTypes(accounts: RegisteredAccount[], settings: RoomSettings) {
  const types: Record<string, RoomType | 'none'> = {};
  for (const account of accounts)
    types[account.id] = settings.accountTypes[account.id] ?? guessRoomType(account);
  return types;
}

/** The accounts treated as TFSA, RRSP or FHSA, open ones first. */
export function trackedAccountIds(accounts: RegisteredAccount[], settings: RoomSettings) {
  const types = accountRoomTypes(accounts, settings);
  return accounts.filter(({ id }) => types[id] !== 'none').map(({ id }) => id);
}

const yearOf = (date: string) => Number(date.substring(0, 4));

/** Days since January 1 of the date's year, counting January 1 as 0. */
function dayOfYear(date: string) {
  const time = Date.UTC(yearOf(date), Number(date.substring(5, 7)) - 1, Number(date.substring(8, 10)));
  return Math.round((time - Date.UTC(yearOf(date), 0, 1)) / 86400000);
}

/**
 * The RRSP deduction year a contribution counts toward. One made in the first 60 days of a year (by March 1,
 * or February 29 in a leap year) counts toward the year before, which is how most people use the deadline.
 */
export function rrspYear(date: string) {
  return dayOfYear(date) < RRSP_FIRST_DAYS ? yearOf(date) - 1 : yearOf(date);
}

const contributionMemo = /contribut/i;
const withdrawalMemo = /withdr[ae]w/i;

/**
 * Sorts each movement in a TFSA, RRSP or FHSA account into contributions, withdrawals and the rest. Money
 * moved in from (or out to) an account of another type counts. Moves between two accounts of the same type,
 * and money that isn't a transfer (interest, gains, fees, balance adjustments), don't, unless the memo says
 * contribution or withdrawal.
 */
export function classifyMovements(data: RegisteredData, settings: RoomSettings): RoomMovement[] {
  const types = accountRoomTypes(data.accounts, settings);
  const names = new Map(data.accounts.map(({ id, name }) => [id, name]));
  const movements: RoomMovement[] = [];

  for (const transaction of data.transactions) {
    const roomType = types[transaction.accountId];
    if (roomType === undefined || roomType === 'none') continue;

    const isIn = transaction.amount > 0;
    const transfer = transaction.transferAccountId;
    const memo = transaction.memo ?? '';
    let kind: MovementKind;
    if (transfer !== null && types[transfer] === roomType) kind = 'internal';
    else if (transfer !== null) kind = isIn ? 'contribution' : 'withdrawal';
    else if (isIn && contributionMemo.test(memo)) kind = 'contribution';
    else if (!isIn && withdrawalMemo.test(memo)) kind = 'withdrawal';
    else kind = 'other';

    movements.push({
      ...transaction,
      roomType,
      accountName: names.get(transaction.accountId) ?? '',
      kind,
      roomYear: roomType === 'rrsp' ? rrspYear(transaction.date) : yearOf(transaction.date),
    });
  }

  return movements.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function totalsByYear(movements: RoomMovement[], type: RoomType) {
  const contributions = new Map<number, number>();
  const withdrawals = new Map<number, number>();
  for (const movement of movements) {
    if (movement.roomType !== type) continue;
    const map =
      movement.kind === 'contribution' ? contributions : movement.kind === 'withdrawal' ? withdrawals : null;
    if (map === null) continue;
    map.set(movement.roomYear, (map.get(movement.roomYear) ?? 0) + Math.abs(movement.amount));
  }
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    contributions: (year: number) => round(contributions.get(year) ?? 0),
    withdrawals: (year: number) => round(withdrawals.get(year) ?? 0),
  };
}

const todayString = (today: Date) =>
  `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

function finish(type: RoomType, years: RoomYear[], next: RoomYear | null, currentYear: number) {
  const current = years.find(({ year }) => year === currentYear) ?? years[years.length - 1] ?? null;
  return { type, years, current, next };
}

/**
 * TFSA room, year by year, from the room on January 1 of the start year. Each new year adds its dollar
 * limit plus everything withdrawn the year before; contributions use it up.
 */
export function tfsaSummary(movements: RoomMovement[], start: TfsaStart, today = new Date()): RoomSummary {
  const totals = totalsByYear(movements, 'tfsa');
  const currentYear = Math.max(today.getFullYear(), start.year);
  const years: RoomYear[] = [];

  let available = start.room;
  let added = start.room;
  let limitPublished = true;
  for (let year = start.year; year <= currentYear + 1; year++) {
    const contributions = totals.contributions(year);
    const withdrawals = totals.withdrawals(year);
    years.push({
      year,
      available,
      added,
      contributions,
      withdrawals,
      remaining: available - contributions,
      limitPublished,
    });
    const limit = tfsaLimit(year + 1);
    added = limit.amount + withdrawals;
    available = available - contributions + added;
    limitPublished = limit.published;
  }

  const next = years.pop() as RoomYear;
  const summary = finish('tfsa', years, next, currentYear);
  const over = summary.current ? -summary.current.remaining : 0;
  const warning =
    over > 0
      ? `You're ${dollars(over)} over your ${summary.current?.year} TFSA room. CRA taxes the excess every month until it's withdrawn or new room covers it.`
      : null;
  return { ...summary, warning };
}

/**
 * RRSP room by deduction year, from a notice of assessment's deduction limit. Each later year adds 18% of the
 * year before's earned income, up to that year's dollar limit, minus any pension adjustment. Withdrawals
 * don't give room back.
 */
export function rrspSummary(movements: RoomMovement[], start: RrspStart, today = new Date()): RoomSummary {
  const totals = totalsByYear(movements, 'rrsp');
  const currentYear = Math.max(rrspYear(todayString(today)), start.year);
  const years: RoomYear[] = [];

  let available = start.limit;
  let added = start.limit;
  let limitPublished = true;
  let missingIncome = false;
  for (let year = start.year; year <= currentYear + 1; year++) {
    const contributions = totals.contributions(year);
    const withdrawals = totals.withdrawals(year);
    const row: RoomYear = {
      year,
      available,
      added,
      contributions,
      withdrawals,
      remaining: available - contributions,
      limitPublished,
    };
    if (missingIncome) row.missingIncome = true;
    years.push(row);

    const income = start.earnedIncome?.[String(year)];
    const pension = start.pensionAdjustment?.[String(year)] ?? 0;
    const limit = rrspLimit(year + 1);
    missingIncome = income === undefined;
    added =
      income === undefined
        ? 0
        : Math.max(0, Math.min(income * RRSP_EARNED_INCOME_RATE, limit.amount) - pension);
    available = available - contributions + added;
    limitPublished = limit.published;
  }

  const next = years.pop() as RoomYear;
  const summary = finish('rrsp', years, next, currentYear);
  const over = summary.current ? -summary.current.remaining : 0;
  let warning: string | null = null;
  if (over > RRSP_EXCESS_BUFFER) {
    warning = `You're ${dollars(over)} over your ${summary.current?.year} RRSP deduction limit. CRA charges 1% a month on anything more than ${dollars(RRSP_EXCESS_BUFFER)} over.`;
  } else if (over > 0) {
    warning = `You're ${dollars(over)} over your ${summary.current?.year} RRSP deduction limit. That's inside CRA's ${dollars(RRSP_EXCESS_BUFFER)} allowance, so there's no tax, but you can't deduct it until you have room.`;
  }
  return { ...summary, warning };
}

/**
 * FHSA participation room, from the room for the start year. Each later year gets $8,000 plus up to $8,000 of
 * unused room carried forward, less any excess from the year before, and never more than what's left of the
 * $40,000 lifetime limit. Withdrawals don't give room back.
 */
export function fhsaSummary(movements: RoomMovement[], start: FhsaStart, today = new Date()): RoomSummary {
  const totals = totalsByYear(movements, 'fhsa');
  const currentYear = Math.max(today.getFullYear(), start.year);
  const years: RoomYear[] = [];

  let available = start.room;
  let added = start.room;
  let contributed = start.contributedBefore;
  let lifetimeLeft = FHSA_LIFETIME_LIMIT - contributed;
  let currentLifetimeLeft = lifetimeLeft;
  for (let year = start.year; year <= currentYear + 1; year++) {
    const contributions = totals.contributions(year);
    const withdrawals = totals.withdrawals(year);
    const remaining = available - contributions;
    years.push({ year, available, added, contributions, withdrawals, remaining, limitPublished: true });

    contributed += contributions;
    lifetimeLeft = Math.max(0, FHSA_LIFETIME_LIMIT - contributed);
    if (year === currentYear) currentLifetimeLeft = lifetimeLeft;
    const carry = Math.min(FHSA_MAX_CARRY_FORWARD, Math.max(0, remaining));
    const excess = Math.max(0, -remaining);
    available = Math.max(0, Math.min(FHSA_ANNUAL_LIMIT + carry - excess, lifetimeLeft));
    added = Math.max(0, available - carry);
  }

  const next = years.pop() as RoomYear;
  const summary = finish('fhsa', years, next, currentYear);
  const over = summary.current ? -summary.current.remaining : 0;
  const warning =
    over > 0
      ? `You're ${dollars(over)} over your ${summary.current?.year} FHSA room. CRA charges 1% a month on the excess until it's withdrawn or new room covers it.`
      : null;
  return { ...summary, warning, lifetimeLeft: currentLifetimeLeft };
}

/** A TFSA start for someone whose every TFSA contribution is in YNAB: room from the year they turned 18. */
export function tfsaStartFromAge(yearTurned18: number): TfsaStart {
  const year = Math.max(yearTurned18, TFSA_FIRST_YEAR);
  return { year, room: tfsaLimit(year).amount };
}

/** An FHSA start for someone whose every FHSA contribution is in YNAB: $8,000 in the year they opened it. */
export function fhsaStartFromOpening(yearOpened: number): FhsaStart {
  return { year: yearOpened, room: FHSA_ANNUAL_LIMIT, contributedBefore: 0 };
}
