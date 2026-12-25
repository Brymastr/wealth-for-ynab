/**
 * Stats page settings as the web app sends them: which group each account counts in for the net worth
 * breakdown, and the interest rate and minimum payment of each debt. Everything is checked and rebuilt here
 * before it is saved, so only these fields, with sensible values, reach the database.
 */
export type AccountGroup = 'cash' | 'investments' | 'registered' | 'property' | 'debt' | 'exclude';

export interface DebtTerms {
  /** Annual interest rate, as a percent. */
  rate: number | null;
  minimumPayment: number | null;
}

export interface StatsSettings {
  accountGroups: Record<string, AccountGroup>;
  debts: Record<string, DebtTerms>;
  /** Paid toward debt each month on top of the minimums, in the payoff plan. */
  extraPayment: number;
}

const MAX_ACCOUNTS = 200;
const MAX_AMOUNT = 100_000_000;
const GROUPS: AccountGroup[] = ['cash', 'investments', 'registered', 'property', 'debt', 'exclude'];

const bad = (message: string) => ({ code: 400, message });

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function accountId(id: string) {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) throw bad('Account ids must be YNAB ids');
  return id;
}

function optionalNumber(value: unknown, name: string, max: number) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) {
    throw bad(`${name} must be a number from 0 to ${max}`);
  }
  return Math.round(value * 1000) / 1000;
}

export function parseStatsSettings(input: unknown): StatsSettings {
  if (!isObject(input)) throw bad('Settings must be an object');

  const groups = input.accountGroups ?? {};
  if (!isObject(groups) || Object.keys(groups).length > MAX_ACCOUNTS) throw bad('accountGroups must be an object');
  const accountGroups: Record<string, AccountGroup> = {};
  for (const [id, group] of Object.entries(groups)) {
    if (typeof group !== 'string' || !GROUPS.includes(group as AccountGroup)) {
      throw bad(`Account groups are ${GROUPS.join(', ')}`);
    }
    accountGroups[accountId(id)] = group as AccountGroup;
  }

  const rawDebts = input.debts ?? {};
  if (!isObject(rawDebts) || Object.keys(rawDebts).length > MAX_ACCOUNTS) throw bad('debts must be an object');
  const debts: Record<string, DebtTerms> = {};
  for (const [id, terms] of Object.entries(rawDebts)) {
    if (!isObject(terms)) throw bad('Each debt must be an object');
    debts[accountId(id)] = {
      rate: optionalNumber(terms.rate, 'rate', 100),
      minimumPayment: optionalNumber(terms.minimumPayment, 'minimumPayment', MAX_AMOUNT),
    };
  }

  const extraPayment = optionalNumber(input.extraPayment ?? 0, 'extraPayment', MAX_AMOUNT) ?? 0;

  return { accountGroups, debts, extraPayment };
}
