/**
 * Registered account contribution optimization: how to split a year's savings across the FHSA, RRSP, TFSA and a
 * regular (taxable) account, given the room left in each, this year's income and the income expected in
 * retirement. It's a rule-of-thumb estimate on 2026 bracket rates, not tax advice.
 *
 * The order it fills accounts in:
 * 1. Money needed within a few years goes to the TFSA (tax-free, withdraw any time), then a regular account.
 * 2. The FHSA, for first-time home buyers: the contribution is deductible and a withdrawal for a first home is
 *    tax-free, and unused FHSA money can move to an RRSP without using RRSP room.
 * 3. The RRSP, but only the part whose deduction saves more than the tax on it in retirement. It walks down the
 *    brackets from this year's income and stops where the rate falls to the expected retirement rate.
 * 4. The TFSA with whatever is left.
 * 5. More RRSP, past that point, with the deduction saved for a higher-income year (growth still sheltered).
 * 6. A regular account for the rest.
 *
 * Pure functions with no Vue or YNAB in them, so other pages (such as a retirement planner) can call them for
 * any year.
 */
import { FHSA_ANNUAL_LIMIT, RRSP_EARNED_INCOME_RATE, rrspLimit, tfsaLimit } from './limits';
import { combinedBrackets, incomeTax, marginalRate, type Province } from './tax';
import type { RoomType } from '@/types';

export type Destination = RoomType | 'taxable';

export const DESTINATIONS: Destination[] = ['fhsa', 'rrsp', 'tfsa', 'taxable'];

export const destinationLabel: Record<Destination, string> = {
  fhsa: 'FHSA',
  rrsp: 'RRSP',
  tfsa: 'TFSA',
  taxable: 'Regular account',
};

export interface OptimizeInput {
  province: Province;
  /** The year being planned: the room year for TFSA and FHSA, the deduction year for RRSP. */
  year: number;
  /** Taxable income for the year before any RRSP or FHSA deduction. */
  income: number;
  /** How much the person can put away in the year, across every account. */
  savings: number;
  /** Expected yearly taxable income in retirement, in today's dollars. */
  retirementIncome: number;
  /** A first-time home buyer who can open (or has) an FHSA. */
  firstHome: boolean;
  /** Part of the savings needed within a few years (an emergency fund, a car), kept out of the RRSP and FHSA. */
  soon: number;
  /** Room left in each account for the year; null when not known, which uses an estimate instead. */
  room: Record<RoomType, number | null>;
}

export type StepReason = 'soon' | 'fhsa' | 'rrsp-deduct' | 'tfsa' | 'rrsp-later' | 'overflow';

export interface Allocation {
  destination: Destination;
  amount: number;
  /** The part claimed as a deduction this year (FHSA and RRSP). */
  deducted: number;
  /** Tax this part saves this year, at bracket rates. */
  taxSaved: number;
  reason: StepReason;
}

export interface OptimizeResult {
  /** The steps in the order they were filled, leaving out empty ones. */
  steps: Allocation[];
  /** The total going to each destination. */
  totals: Record<Destination, number>;
  /** Deductions claimed this year, and the tax they save. */
  deducted: number;
  refund: number;
  /** Combined bracket rate on the last dollar of income, before and after the deductions. */
  rateNow: number;
  rateAfter: number;
  /** Combined bracket rate on the last dollar of the expected retirement income. */
  retirementRate: number;
  /** How much RRSP deduction is worth claiming this year (before room limits). */
  rrspWorthDeducting: number;
  /** Room used for each registered account, and what's left of it after the plan. */
  room: Record<RoomType, { available: number; used: number; left: number; estimated: boolean }>;
}

const whole = (value: number) => Math.max(0, Math.round(value));

/** An estimate of a year's room for someone whose figures aren't entered: one year's new room. */
export function estimatedRoom(type: RoomType, year: number, income: number, firstHome: boolean) {
  if (type === 'tfsa') return tfsaLimit(year).amount;
  if (type === 'rrsp') return whole(Math.min(income * RRSP_EARNED_INCOME_RATE, rrspLimit(year).amount));
  return firstHome ? FHSA_ANNUAL_LIMIT : 0;
}

/**
 * How much deduction from `income` saves more than `threshold` on every dollar: the income above the point where
 * the combined bracket rate drops to `threshold` or below.
 */
export function deductionAboveRate(income: number, province: Province, threshold: number) {
  if (income <= 0) return 0;
  const brackets = combinedBrackets(province);
  let floor = 0;
  let from = 0;
  for (const { upTo, rate } of brackets) {
    // the highest bracket start at or below income whose rate is at or under the threshold
    if (from >= income) break;
    if (rate <= threshold + 1e-9) floor = Math.min(upTo, income);
    from = upTo;
  }
  return whole(income - floor);
}

export function optimizeContributions(input: OptimizeInput): OptimizeResult {
  const income = Math.max(0, input.income);
  const firstHome = input.firstHome;

  const room = {} as OptimizeResult['room'];
  for (const type of ['tfsa', 'rrsp', 'fhsa'] as RoomType[]) {
    const known = input.room[type];
    const available =
      type === 'fhsa' && !firstHome ? 0 : whole(known ?? estimatedRoom(type, input.year, income, firstHome));
    room[type] = { available, used: 0, left: available, estimated: known === null && available > 0 };
  }

  const steps: Allocation[] = [];
  let remaining = whole(input.savings);
  let deducted = 0;

  const put = (destination: Destination, wanted: number, reason: StepReason, deduct: boolean) => {
    let amount = whole(Math.min(wanted, remaining));
    if (destination !== 'taxable') amount = Math.min(amount, room[destination].left);
    if (amount <= 0) return 0;
    let taxSaved = 0;
    if (deduct) {
      const before = incomeTax(income - deducted, input.province);
      const after = incomeTax(Math.max(0, income - deducted - amount), input.province);
      taxSaved = Math.round(before - after);
      deducted += amount;
    }
    if (destination !== 'taxable') {
      room[destination].used += amount;
      room[destination].left -= amount;
    }
    remaining -= amount;
    steps.push({ destination, amount, deducted: deduct ? amount : 0, taxSaved, reason });
    return amount;
  };

  const retirementRate = marginalRate(Math.max(0, input.retirementIncome), input.province);

  // 1. money needed soon
  const soon = Math.min(whole(input.soon), remaining);
  const soonInTfsa = put('tfsa', soon, 'soon', false);
  put('taxable', soon - soonInTfsa, 'soon', false);

  // 2. FHSA
  if (firstHome) put('fhsa', remaining, 'fhsa', true);

  // 3. RRSP while the deduction beats the retirement rate
  const rrspWorthDeducting = deductionAboveRate(income - deducted, input.province, retirementRate);
  put('rrsp', rrspWorthDeducting, 'rrsp-deduct', true);

  // 4. TFSA
  put('tfsa', remaining, 'tfsa', false);

  // 5. more RRSP, deduction saved for later
  put('rrsp', remaining, 'rrsp-later', false);

  // 6. the rest
  put('taxable', remaining, 'overflow', false);

  const totals: Record<Destination, number> = { fhsa: 0, rrsp: 0, tfsa: 0, taxable: 0 };
  for (const step of steps) totals[step.destination] += step.amount;

  return {
    steps,
    totals,
    deducted,
    refund: Math.round(incomeTax(income, input.province) - incomeTax(income - deducted, input.province)),
    rateNow: marginalRate(income, input.province),
    rateAfter: marginalRate(income - deducted, input.province),
    retirementRate,
    rrspWorthDeducting,
    room,
  };
}

/**
 * Even monthly amounts for each destination, for YNAB category targets: the year's total over the months
 * left to contribute in. Rounded up to the dollar so the months add up to at least the total.
 */
export function monthlyTargets(totals: Record<Destination, number>, months: number) {
  const count = Math.max(1, Math.round(months));
  const result = {} as Record<Destination, number>;
  for (const destination of DESTINATIONS) result[destination] = Math.ceil(totals[destination] / count);
  return result;
}

/**
 * Months left to contribute toward `year` from `today`, counting the current month: through December for the
 * TFSA, FHSA and a regular account, and through February of the next year for the RRSP (its deadline is in the
 * first days of March). A year that hasn't started gets 12 (the RRSP's March-to-February window).
 */
export function monthsLeft(destination: Destination, year: number, today = new Date()) {
  const thisYear = today.getFullYear();
  const month = today.getMonth(); // 0 = January
  if (destination === 'rrsp') {
    // the window runs March of `year` through February of `year + 1`
    if (thisYear < year || (thisYear === year && month < 2)) return 12;
    const left = (year + 1 - thisYear) * 12 + 2 - month;
    return Math.max(0, Math.min(12, left));
  }
  if (thisYear < year) return 12;
  if (thisYear > year) return 0;
  return 12 - month;
}
