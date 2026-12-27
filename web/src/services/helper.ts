import {
  differenceInHours,
  differenceInMinutes,
  differenceInDays,
  differenceInMonths,
  differenceInWeeks,
  differenceInYears,
  format,
  getMonth,
} from 'date-fns';
import { type DateRangeIndices, type WorthDate } from '@/types';

export function formatDate(date: string | Date) {
  return format(new Date(date), 'MMM yyyy');
}

export function getUnixTime() {
  return Math.round(Date.now() / 1000);
}

export function daysInMonth(inputDate: Date | string) {
  let year: number;
  let month: number;

  if (typeof inputDate === 'string') {
    if (!inputDate.match(/^[0-9]{4}-[0-9]{2}-[0-9]{2}[0-9TZ:.+-]*$/))
      throw new Error(`${inputDate} is not a valid date string`);
    year = parseInt(inputDate.substring(0, 4));
    month = parseInt(inputDate.substring(5, 7)) - 1;
  } else {
    year = inputDate.getFullYear();
    month = inputDate.getMonth();
  }

  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function isBefore(date: Date, dateToCompare: Date) {
  return date < dateToCompare;
}

export function isAfter(date: Date, dateToCompare: Date) {
  return date > dateToCompare;
}

export function isSameDay(d1: Date, d2: Date) {
  const d1Year = d1.getUTCFullYear();
  const d2Year = d2.getUTCFullYear();
  const d1Month = d1.getUTCMonth();
  const d2Month = d2.getUTCMonth();
  const d1Day = d1.getUTCDate();
  const d2Day = d2.getUTCDate();
  return d1Year === d2Year && d1Month === d2Month && d1Day === d2Day;
}

export function formatEndOfMonth(str?: string | null) {
  // YYYY-MM-DD of the date in UTC
  const dateFormatted = new Date(str ?? '').toISOString().substring(0, 10);
  const days = daysInMonth(dateFormatted);
  const end = `${dateFormatted.substring(0, 8)}${days}`;

  return end;
}

// halfCeil rounds -1234.5 to -1234, matching how amounts were shown before.
// Browsers without roundingMode ignore it and round half away from zero instead.
const currencyOptions: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  roundingMode: 'halfCeil',
};

// A small negative amount that rounds to zero shows as $0, not -$0
function dropNegativeZero(formatted: string) {
  return formatted.replace(/^-(\$0(\.00)?)$/, '$1');
}
const wholeDollars = new Intl.NumberFormat('en-US', { ...currencyOptions, maximumFractionDigits: 0 });
const compactDollars = new Intl.NumberFormat('en-US', {
  ...currencyOptions,
  notation: 'compact',
  maximumFractionDigits: 0,
});
const dollarsAndCents = new Intl.NumberFormat('en-US', currencyOptions);

/** Whole dollars, abbreviated from 10,000 ($12k, $2m) unless full is set. */
export function formatCurrency(number: number | string, full = false) {
  if (typeof number === 'string') number = parseFloat(number);
  if (full || Math.abs(number) < 10000) return dropNegativeZero(wholeDollars.format(number));
  else return compactDollars.format(number).toLowerCase();
}

/** Currency with cents, for single deposits such as a paycheque. */
export function formatCurrencyCents(number: number | string) {
  if (typeof number === 'string') number = parseFloat(number);
  return dropNegativeZero(dollarsAndCents.format(number));
}

export function isBetween(test: Date, start: Date, end: Date) {
  const beforeEnd = isBefore(test, end);
  const afterStart = isAfter(test, start);
  const sameDay = isSameDay(test, start) || isSameDay(test, end);
  return (beforeEnd && afterStart) || sameDay;
}

export function createDateList(input: WorthDate[]) {
  return input.map(({ date }) => formatEndOfMonth(date)) ?? [];
}

/**
 * Carry a saved date range over to a freshly loaded list of months. Indices alone can point at other months once the
 * list grows (a new month, or older history), so the range follows its months: a range that ended at the latest month
 * still ends at the latest one, and one that started at the earliest still starts at the earliest.
 */
export function carryDateRange(
  newList: string[],
  oldList: string[] = [],
  oldStart?: number,
  oldEnd?: number,
): DateRangeIndices {
  const last = Math.max(newList.length - 1, 0);
  const find = (index: number | undefined) => (index === undefined ? -1 : newList.indexOf(oldList[index]));

  const endWasLatest = oldEnd === undefined || oldEnd >= oldList.length - 1;
  const foundEnd = find(oldEnd);
  const endIndex = endWasLatest || foundEnd === -1 ? last : foundEnd;

  const foundStart = find(oldStart);
  const startIndex = !oldStart || foundStart === -1 ? 0 : Math.min(foundStart, endIndex);

  return { startIndex, endIndex };
}

const TimeUnits = ['year', 'month', 'week', 'day', 'hour', 'minute'] as const;
type UnitOfTime = (typeof TimeUnits)[number];

export function diffX(date: Date, unit: UnitOfTime) {
  const now = new Date();
  let diff = 0;
  switch (unit) {
    case 'year':
      diff = differenceInYears(now, date);
      break;
    case 'month':
      diff = differenceInMonths(now, date);
      break;
    case 'week':
      diff = differenceInWeeks(now, date);
      break;
    case 'day':
      diff = differenceInDays(now, date);
      break;
    case 'hour':
      diff = differenceInHours(now, date);
      break;
    case 'minute':
      diff = differenceInMinutes(now, date);
      break;
  }
  return diff;
}

export function dateDifFormat(date: string) {
  let message: string | null = null;

  for (const range of TimeUnits) {
    const diff = diffX(new Date(date), range);
    if (diff > 0) {
      const ps = diff === 1 ? range : range + 's';
      message = `${diff} ${ps} ago`;
      break;
    }
  }

  if (!message) message = 'Just now';

  return message;
}

export function getDiffByMonth(netWorth: WorthDate[]) {
  const months: number[][] = Array.from(Array(12), () => []);

  for (const [, { date, worth, previous }] of netWorth.entries()) {
    const month = getMonth(new Date(date));
    const diff = worth - (previous?.worth ?? 0);

    months[month].push(diff);
  }

  // `months` is a 2d array with each higher order array referencing a month
  return months.map(month => Math.round(month.reduce((acc, cur) => acc + cur, 0) / month.length));
}

export function wait(ms = 1000) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function getYearMonth(date: string) {
  return date.substring(0, 7);
}

export function greaterOf(a: number, b: number) {
  return a >= b ? a : b;
}
