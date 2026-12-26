/** What the stats endpoint returns. Money is in the budget's currency. */

export interface StatsAccount {
  id: string;
  name: string;
  /** YNAB's account type, such as checking, creditCard, mortgage or otherAsset. */
  type: string;
  onBudget: boolean;
  closed: boolean;
  balance: number;
  /** The latest annual rate YNAB has for a loan account, as a percent. */
  interestRate: number | null;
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
  income: number;
  /** Net spending by category id. Positive is money spent. */
  spending: Record<string, number>;
  /** Net money moved from on-budget accounts into tracking accounts. */
  savedToTracking: number;
  /** Each account's balance at the end of the month. */
  balances: Record<string, number>;
}

export interface CpiObservation {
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

export interface StatsData {
  accounts: StatsAccount[];
  categories: StatsCategory[];
  months: StatsMonth[];
  cpi: Cpi | null;
}

/** Which part of the net worth breakdown an account counts in. */
export type AccountGroup = 'cash' | 'investments' | 'registered' | 'property' | 'debt' | 'exclude';

export interface DebtTerms {
  /** Annual interest rate, as a percent. */
  rate: number | null;
  minimumPayment: number | null;
}

export interface StatsSettings {
  /** Groups the user picked. Accounts not listed fall back to a guess from their type and name. */
  accountGroups: Record<string, AccountGroup>;
  /** Interest rates and minimum payments the user entered, by account. */
  debts: Record<string, DebtTerms>;
  /** Paid toward debt each month on top of the minimums. */
  extraPayment: number;
}
