import { Account, CategoryGroupWithCategories, TransactionDetail } from 'ynab';

/**
 * The slice of a YNAB plan that "Ask your money" answers from: accounts, this month's categories and a few years
 * of transactions, trimmed to plain values in dollars. It lives only for one question; nothing here is stored.
 */

export interface AskAccount {
  name: string;
  type: string;
  onBudget: boolean;
  closed: boolean;
  balance: number;
}

export interface AskCategory {
  group: string;
  name: string;
  hidden: boolean;
  /** This month's figures, as YNAB shows them. */
  assigned: number;
  activity: number;
  available: number;
  /** The category's target amount, when it has one. */
  target: number | null;
}

/** One row of money moving. Split transactions are expanded, one row per split. */
export interface AskTransaction {
  date: string;
  amount: number;
  payee: string;
  category: string;
  group: string;
  account: string;
  memo: string;
  /** A transfer between two of the plan's own accounts. */
  transfer: boolean;
  /** Whether the account it's in is on budget (cash and cards) rather than tracking (investments, loans). */
  onBudget: boolean;
}

export interface AskData {
  /** Today, YYYY-MM-DD, in UTC. */
  today: string;
  /** The first day of transaction history included, YYYY-MM-DD. */
  since: string;
  accounts: AskAccount[];
  categories: AskCategory[];
  transactions: AskTransaction[];
}

/** How many years of transactions a question can look at. */
export const HISTORY_YEARS = 3;

export const dollars = (milliunits: number | null | undefined) => +((milliunits ?? 0) / 1000).toFixed(2);

/** January 1, `HISTORY_YEARS` years before the year `today` is in, as YYYY-MM-DD. */
export function askHistoryStart(today: Date = new Date()): string {
  return `${today.getUTCFullYear() - HISTORY_YEARS}-01-01`;
}

export function toAskData(
  transactions: TransactionDetail[],
  accounts: Account[],
  groups: CategoryGroupWithCategories[],
  since: string,
  today: Date = new Date(),
): AskData {
  const liveAccounts = accounts.filter(account => !account.deleted);
  const accountById = new Map(liveAccounts.map(account => [account.id, account]));

  const groupByCategory = new Map<string, string>();
  const categories: AskCategory[] = [];
  for (const group of groups) {
    if (group.deleted) continue;
    for (const category of group.categories) {
      if (category.deleted) continue;
      groupByCategory.set(category.id, group.name);
      // YNAB's own bookkeeping group holds Ready to Assign and the credit card payment categories
      if (group.name === 'Internal Master Category') continue;
      categories.push({
        group: group.name,
        name: category.name,
        hidden: category.hidden || group.hidden,
        assigned: dollars(category.budgeted),
        activity: dollars(category.activity),
        available: dollars(category.balance),
        target: category.goal_target ? dollars(category.goal_target) : null,
      });
    }
  }

  const rows: AskTransaction[] = [];
  for (const transaction of transactions) {
    if (transaction.deleted || transaction.date < since) continue;
    const account = accountById.get(transaction.account_id);
    if (!account) continue;

    const base = {
      date: transaction.date,
      payee: transaction.payee_name ?? '',
      account: account.name,
      onBudget: account.on_budget,
    };
    const live = (transaction.subtransactions ?? []).filter(sub => !sub.deleted);

    if (live.length > 0) {
      for (const sub of live) {
        rows.push({
          ...base,
          amount: dollars(sub.amount),
          payee: sub.payee_name ?? base.payee,
          category: sub.category_name ?? '',
          group: (sub.category_id && groupByCategory.get(sub.category_id)) || '',
          memo: sub.memo ?? transaction.memo ?? '',
          transfer: Boolean(sub.transfer_account_id),
        });
      }
    } else {
      rows.push({
        ...base,
        amount: dollars(transaction.amount),
        category: transaction.category_name ?? '',
        group: (transaction.category_id && groupByCategory.get(transaction.category_id)) || '',
        memo: transaction.memo ?? '',
        transfer: Boolean(transaction.transfer_account_id),
      });
    }
  }
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return {
    today: today.toISOString().substring(0, 10),
    since,
    accounts: liveAccounts.map(account => ({
      name: account.name,
      type: String(account.type),
      onBudget: account.on_budget,
      closed: account.closed,
      balance: dollars(account.balance),
    })),
    categories,
    transactions: rows,
  };
}
