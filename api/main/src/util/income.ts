import { Account, TransactionDetail } from 'ynab';

/**
 * A single inflow of money that could be income, trimmed down to what the web app needs.
 * Amounts are in the budget's currency (not YNAB milliunits).
 */
export interface IncomeTransaction {
  id: string;
  date: string;
  amount: number;
  payeeId: string | null;
  payeeName: string | null;
  accountId: string;
  accountName: string;
  memo: string | null;
}

/**
 * Pick out the transactions that could be income:
 * - money coming in (amount > 0)
 * - not deleted
 * - not a transfer between the user's own accounts
 * - into an on-budget account (tracking accounts such as brokerage or stock plan accounts are left out)
 */
export function toIncomeTransactions(
  transactions: TransactionDetail[],
  accounts: Account[],
): IncomeTransaction[] {
  const onBudgetAccountIds = new Set(
    accounts.filter(account => account.on_budget).map(account => account.id),
  );

  return transactions
    .filter(transaction => !transaction.deleted)
    .filter(transaction => transaction.amount > 0)
    .filter(transaction => !transaction.transfer_account_id)
    .filter(transaction => onBudgetAccountIds.has(transaction.account_id))
    .map(transaction => ({
      id: transaction.id,
      date: transaction.date,
      amount: +(transaction.amount / 1000).toFixed(2),
      payeeId: transaction.payee_id ?? null,
      payeeName: transaction.payee_name ?? null,
      accountId: transaction.account_id,
      accountName: transaction.account_name,
      memo: transaction.memo ?? null,
    }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
