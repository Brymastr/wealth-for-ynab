import type { WorthDate } from '@/types';

/**
 * A short projection of net worth past the latest month, for Horizon's coral line: each month adds the plan's average
 * monthly change over its last year, and the likely band widens by one standard deviation of those changes times the
 * square root of the months ahead (about two in three months landed inside it, if the past year is a guide).
 */
export interface ProjectedMonth {
  date: string;
  worth: number;
  low: number;
  high: number;
}

const roundCents = (value: number) => Math.round(value * 100) / 100;

/** The month end `ahead` months after a YYYY-MM-DD date. */
export function monthEndAfter(date: string, ahead: number) {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  return new Date(Date.UTC(year, month + ahead, 0)).toISOString().slice(0, 10);
}

export function projectNetWorth(history: WorthDate[], months = 6, window = 12): ProjectedMonth[] {
  // three changes at least, or there's no usual to project from
  if (history.length < 4 || months < 1) return [];

  const recent = history.slice(-(window + 1));
  const changes = recent.slice(1).map((month, i) => month.worth - recent[i].worth);
  const mean = changes.reduce((sum, change) => sum + change, 0) / changes.length;
  const variance = changes.reduce((sum, change) => sum + (change - mean) ** 2, 0) / (changes.length - 1);
  const spread = Math.sqrt(variance);

  const last = history[history.length - 1];
  return Array.from({ length: months }, (_, i) => {
    const ahead = i + 1;
    const worth = last.worth + mean * ahead;
    const band = spread * Math.sqrt(ahead);
    return {
      date: monthEndAfter(last.date, ahead),
      worth: roundCents(worth),
      low: roundCents(worth - band),
      high: roundCents(worth + band),
    };
  });
}
