import { Account, Category, CategoryGroupWithCategories, TransactionDetail } from 'ynab';

/**
 * Monthly totals for the stats page: income, spending by category, money moved into tracking accounts, and
 * each account's balance at the end of every month. The web app works out every stat from these, so the
 * transactions themselves never leave this function and nothing is stored.
 */

/** An account, trimmed to what the stats page needs. Money is in the budget's currency. */
export interface StatsAccount {
  id: string;
  name: string;
  /** YNAB's account type, such as checking, creditCard, mortgage or otherAsset. */
  type: string;
  onBudget: boolean;
  closed: boolean;
  balance: number;
  /** The latest annual interest rate YNAB has for a loan account, as a percent (5.25 is 5.25%). */
  interestRate: number | null;
  /** The latest minimum monthly payment YNAB has for a loan account. */
  minimumPayment: number | null;
}

export interface StatsCategory {
  id: string;
  name: string;
  groupName: string;
  hidden: boolean;
}

export interface StatsMonth {
  /** YYYY-MM */
  month: string;
  /** Inflows to Ready to Assign, leaving out starting balances and balance adjustments. */
  income: number;
  /** Net outflows from on-budget accounts by category (refunds come off). Positive is money spent. */
  spending: Record<string, number>;
  /** Net money moved from on-budget accounts into tracking (off-budget) accounts. */
  savedToTracking: number;
  /** Each account's balance at the end of the month. */
  balances: Record<string, number>;
}

export interface CpiObservation {
  /** YYYY-MM */
  month: string;
  value: number;
}

export interface Cpi {
  seriesId: string;
  label: string;
  source: string;
  sourceUrl: string;
  observations: CpiObservation[];
}

export interface StatsResponse {
  accounts: StatsAccount[];
  categories: StatsCategory[];
  months: StatsMonth[];
  cpi: Cpi | null;
}

/** The id the response uses for spending with no category. */
export const UNCATEGORIZED = 'uncategorized';

/** Payees YNAB uses for its own entries, which aren't income even though they land in Ready to Assign. */
const NOT_INCOME_PAYEES = ['Starting Balance', 'Reconciliation Balance Adjustment', 'Manual Balance Adjustment'];

const toDollars = (milliunits: number) => milliunits / 1000;
const round = (value: number) => Math.round(value * 100) / 100;
const monthOf = (date: string) => date.slice(0, 7);

/** The most recent value of a YNAB loan field (a map of dates to values), or null. */
function latest(values: Record<string, number> | null | undefined): number | null {
  if (!values) return null;
  const dates = Object.keys(values).sort();
  if (dates.length === 0) return null;
  const value = values[dates[dates.length - 1]];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Loan fields YNAB's API returns on loan accounts. The ynab package's types are older and leave them out. */
export interface LoanFields {
  debt_interest_rates?: Record<string, number> | null;
  debt_minimum_payments?: Record<string, number> | null;
}

export function toStatsAccounts(accounts: (Account & LoanFields)[]): StatsAccount[] {
  return accounts
    .filter(account => !account.deleted)
    .map(account => {
      // YNAB keeps loan rates in thousandths of a percent (3375 is 3.375%) and payments in milliunits
      const rate = latest(account.debt_interest_rates);
      const payment = latest(account.debt_minimum_payments);
      return {
        id: account.id,
        name: account.name,
        type: String(account.type),
        onBudget: account.on_budget,
        closed: account.closed,
        balance: round(toDollars(account.balance)),
        interestRate: rate === null ? null : rate / 1000,
        minimumPayment: payment === null ? null : round(toDollars(payment)),
      };
    });
}

/** Every visible or hidden category, leaving out YNAB's internal ones (Ready to Assign, credit card payments). */
export function toStatsCategories(groups: CategoryGroupWithCategories[]): StatsCategory[] {
  return groups
    .filter(group => !group.deleted && group.name !== 'Internal Master Category')
    .flatMap(group =>
      (group.categories ?? [])
        .filter((category: Category) => !category.deleted)
        .map(category => ({
          id: category.id,
          name: category.name,
          groupName: group.name,
          hidden: category.hidden || group.hidden,
        })),
    );
}

/** The ids of YNAB's Ready to Assign categories ("Inflow: Ready to Assign", or its older name). */
export function readyToAssignIds(groups: CategoryGroupWithCategories[]): Set<string> {
  const ids = new Set<string>();
  for (const group of groups) {
    if (group.name !== 'Internal Master Category') continue;
    for (const category of group.categories ?? []) {
      if (/^(Inflow|Ready to Assign|To be Budgeted)/i.test(category.name)) ids.add(category.id);
    }
  }
  return ids;
}

interface Part {
  amount: number;
  categoryId: string | null;
  transferAccountId: string | null;
  payeeName: string | null;
}

/** A transaction, or each part of a split one, since parts can have different categories. */
function parts(transaction: TransactionDetail): Part[] {
  const subs = (transaction.subtransactions ?? []).filter(part => !part.deleted);
  if (subs.length === 0) {
    return [
      {
        amount: transaction.amount,
        categoryId: transaction.category_id ?? null,
        transferAccountId: transaction.transfer_account_id ?? null,
        payeeName: transaction.payee_name ?? null,
      },
    ];
  }
  return subs.map(part => ({
    amount: part.amount,
    categoryId: part.category_id ?? null,
    transferAccountId: part.transfer_account_id ?? null,
    payeeName: part.payee_name ?? transaction.payee_name ?? null,
  }));
}

/** Every month from `first` to `last` (YYYY-MM), both included. */
export function monthRange(first: string, last: string): string[] {
  const months: string[] = [];
  let [year, month] = first.split('-').map(Number);
  const [lastYear, lastMonth] = last.split('-').map(Number);
  while (year < lastYear || (year === lastYear && month <= lastMonth)) {
    months.push(`${year}-${String(month).padStart(2, '0')}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

export function toStatsMonths(
  transactions: TransactionDetail[],
  accounts: StatsAccount[],
  groups: CategoryGroupWithCategories[],
  today = new Date(),
): StatsMonth[] {
  const live = transactions.filter(transaction => !transaction.deleted);
  if (live.length === 0) return [];

  const onBudget = new Map(accounts.map(account => [account.id, account.onBudget]));
  const income = readyToAssignIds(groups);

  const dates = live.map(({ date }) => date).sort();
  const thisMonth = today.toISOString().slice(0, 7);
  const lastMonth = monthOf(dates[dates.length - 1]) > thisMonth ? monthOf(dates[dates.length - 1]) : thisMonth;
  const months = monthRange(monthOf(dates[0]), lastMonth);

  // money per month, in milliunits so the sums stay exact
  const totals = new Map(
    months.map(month => [
      month,
      { income: 0, spending: new Map<string, number>(), saved: 0, change: new Map<string, number>() },
    ]),
  );

  for (const transaction of live) {
    const total = totals.get(monthOf(transaction.date));
    if (!total) continue;
    total.change.set(transaction.account_id, (total.change.get(transaction.account_id) ?? 0) + transaction.amount);

    if (!onBudget.get(transaction.account_id)) continue;
    for (const part of parts(transaction)) {
      if (part.transferAccountId) {
        // a transfer to another on-budget account (a credit card payment, say) moves money around without
        // spending it; one to a tracking account is money set aside
        if (onBudget.get(part.transferAccountId) === false) total.saved -= part.amount;
        continue;
      }
      if (part.categoryId !== null && income.has(part.categoryId)) {
        if (!NOT_INCOME_PAYEES.includes(part.payeeName ?? '')) total.income += part.amount;
        continue;
      }
      const categoryId = part.categoryId ?? UNCATEGORIZED;
      total.spending.set(categoryId, (total.spending.get(categoryId) ?? 0) - part.amount);
    }
  }

  const running = new Map<string, number>();
  return months.map(month => {
    const total = totals.get(month)!;
    for (const [accountId, change] of total.change) running.set(accountId, (running.get(accountId) ?? 0) + change);

    const spending: Record<string, number> = {};
    for (const [categoryId, amount] of total.spending) {
      if (amount !== 0) spending[categoryId] = round(toDollars(amount));
    }
    const balances: Record<string, number> = {};
    for (const [accountId, balance] of running) balances[accountId] = round(toDollars(balance));

    return {
      month,
      income: round(toDollars(total.income)),
      spending,
      savedToTracking: round(toDollars(total.saved)),
      balances,
    };
  });
}

/** Statistics Canada's total CPI, all items, not seasonally adjusted (2002=100), as the Bank of Canada serves it. */
export const CPI_SERIES = 'V41690973';
export const CPI_URL = `https://www.bankofcanada.ca/valet/observations/${CPI_SERIES}/json`;

/** Reads a Bank of Canada Valet observations response. Returns null when it doesn't look like one. */
export function parseValetCpi(body: unknown): Cpi | null {
  if (typeof body !== 'object' || body === null) return null;
  const { observations } = body as { observations?: unknown };
  if (!Array.isArray(observations)) return null;

  const parsed: CpiObservation[] = [];
  for (const observation of observations) {
    if (typeof observation !== 'object' || observation === null) continue;
    const { d } = observation as { d?: unknown };
    const series = (observation as Record<string, unknown>)[CPI_SERIES] as { v?: unknown } | undefined;
    const value = Number(series?.v);
    if (typeof d !== 'string' || !/^\d{4}-\d{2}/.test(d) || !Number.isFinite(value) || value <= 0) continue;
    parsed.push({ month: d.slice(0, 7), value });
  }
  if (parsed.length === 0) return null;
  parsed.sort((a, b) => (a.month < b.month ? -1 : 1));

  return {
    seriesId: CPI_SERIES,
    label: 'Consumer Price Index, all items, Canada (2002=100)',
    source: 'Statistics Canada, via the Bank of Canada Valet API',
    sourceUrl: 'https://www.bankofcanada.ca/rates/price-indexes/cpi/',
    observations: parsed,
  };
}
