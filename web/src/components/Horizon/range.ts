import type { DateRangeIndices } from '@/types';

/**
 * The Horizon timeline's range, as months. The months come from the plan's date list (month ends such as
 * 2026-03-31), and the address keeps a range as `?from=2024-01&to=2026-12`, so a refresh or a shared link opens the
 * same months. A range over the whole plan leaves the address alone.
 */

export const PRESETS = [
  { label: '1Y', months: 12, long: 'a year' },
  { label: '3Y', months: 36, long: 'three years' },
  { label: '5Y', months: 60, long: 'five years' },
  { label: 'All', months: undefined, long: '' },
] as const;

export type Preset = (typeof PRESETS)[number];

/** The handles stay at least three months apart, as the current slider's do, unless the plan is shorter. */
export const minGap = (dates: string[]) => Math.min(3, Math.max(dates.length - 1, 0));

const month = (date: string) => date.slice(0, 7);
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** A preset fits when the plan has at least that many months before its last one, as with the current slider. */
export function fits(dates: string[], months?: number) {
  return months === undefined || months <= dates.length - 1;
}

export function presetRange(dates: string[], months?: number): DateRangeIndices {
  const last = Math.max(dates.length - 1, 0);
  return { startIndex: months === undefined ? 0 : Math.max(last - months, 0), endIndex: last };
}

/** The preset a range matches, if any. A preset that doesn't fit the plan never matches, even when All would. */
export function activePreset(dates: string[], { startIndex, endIndex }: DateRangeIndices) {
  return PRESETS.find(({ months }) => {
    if (!fits(dates, months)) return false;
    const range = presetRange(dates, months);
    return range.startIndex === startIndex && range.endIndex === endIndex;
  });
}

export function rangeToQuery(dates: string[], { startIndex, endIndex }: DateRangeIndices) {
  const whole = startIndex === 0 && endIndex === dates.length - 1;
  if (whole || !dates[startIndex] || !dates[endIndex]) return {};
  return { from: month(dates[startIndex]), to: month(dates[endIndex]) };
}

/**
 * The range a link asks for. A month outside the plan falls back to its end of the plan, and a range shorter than the
 * handles allow grows from its start. Returns nothing when the link has no range or a malformed one.
 */
export function rangeFromQuery(dates: string[], from?: unknown, to?: unknown): DateRangeIndices | undefined {
  if (dates.length === 0) return undefined;
  const fromMonth = typeof from === 'string' && MONTH.test(from) ? from : undefined;
  const toMonth = typeof to === 'string' && MONTH.test(to) ? to : undefined;
  if (!fromMonth && !toMonth) return undefined;

  const last = dates.length - 1;
  const months = dates.map(month);
  // the first month at or after `from`, and the last at or before `to`
  const start = fromMonth ? months.findIndex(m => m >= fromMonth) : 0;
  const end = toMonth ? months.findLastIndex(m => m <= toMonth) : last;
  let startIndex = start === -1 ? last : start;
  let endIndex = end === -1 ? 0 : end;
  if (startIndex > endIndex) [startIndex, endIndex] = [endIndex, startIndex];

  const gap = minGap(dates);
  if (endIndex - startIndex < gap) {
    endIndex = Math.min(startIndex + gap, last);
    startIndex = Math.max(endIndex - gap, 0);
  }
  return { startIndex, endIndex };
}

export const sameRange = (a?: DateRangeIndices, b?: DateRangeIndices) =>
  a?.startIndex === b?.startIndex && a?.endIndex === b?.endIndex;
