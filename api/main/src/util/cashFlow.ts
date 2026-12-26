import { Account, TransactionDetail } from 'ynab';

/**
 * What a movement of money does to the user's cash (their on-budget accounts):
 * - income: money coming in that isn't a transfer
 * - spending: money going out that isn't a transfer
 * - saving: a transfer to or from a tracking account, such as a brokerage, TFSA or stock plan
 * Transfers between two on-budget accounts don't change their cash, so they're left out.
 */
export type CashFlowKind = 'income' | 'spending' | 'saving';

/** One movement of cash, trimmed down to what the forecast page needs. Amounts are in dollars. */
export interface CashFlowTransaction {
  id: string;
  date: string;
  amount: number;
  kind: CashFlowKind;
  payeeName: string | null;
  accountName: string;
}

export interface CashFlowResponse {
  /** The first day of history included, YYYY-MM-DD. */
  since: string;
  /** What the on-budget accounts hold today (credit card balances count against it, as in YNAB). */
  cashBalance: number;
  /** How many on-budget accounts are open. */
  accountCount: number;
  transactions: CashFlowTransaction[];
}

/** How many months back the forecast looks, counting this one. */
export const HISTORY_MONTHS = 25;

const dollars = (milliunits: number) => +(milliunits / 1000).toFixed(2);

/** The first day of the month `HISTORY_MONTHS - 1` months before the one `today` is in, as YYYY-MM-DD. */
export function historyStart(today: Date = new Date()): string {
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (HISTORY_MONTHS - 1), 1));
  return start.toISOString().substring(0, 10);
}

/** The payees YNAB uses for its own bookkeeping, which aren't real money coming or going. */
const bookkeepingPayees = new Set(['Starting Balance']);

export function toCashFlow(transactions: TransactionDetail[], accounts: Account[], since: string): CashFlowResponse {
  const live = accounts.filter(account => !account.deleted);
  const onBudget = new Set(live.filter(account => account.on_budget).map(account => account.id));

  const kindOf = (amount: number, transferAccountId: string | null | undefined): CashFlowKind | null => {
    if (transferAccountId) return onBudget.has(transferAccountId) ? null : 'saving';
    return amount > 0 ? 'income' : 'spending';
  };

  const movements = transactions
    .filter(transaction => !transaction.deleted)
    .filter(transaction => onBudget.has(transaction.account_id))
    .filter(transaction => transaction.date >= since)
    .filter(transaction => !bookkeepingPayees.has(transaction.payee_name ?? ''))
    .flatMap(transaction => {
      const parts = (transaction.subtransactions ?? []).filter(part => !part.deleted);
      const pieces =
        parts.length === 0
          ? [
              {
                id: transaction.id,
                amount: transaction.amount,
                transferAccountId: transaction.transfer_account_id,
                payeeName: transaction.payee_name ?? null,
              },
            ]
          : parts.map(part => ({
              id: part.id,
              amount: part.amount,
              transferAccountId: part.transfer_account_id,
              payeeName: part.payee_name ?? transaction.payee_name ?? null,
            }));
      return pieces.flatMap(piece => {
        const kind = kindOf(piece.amount, piece.transferAccountId);
        if (kind === null || piece.amount === 0) return [];
        return [
          {
            id: piece.id,
            date: transaction.date,
            amount: dollars(piece.amount),
            kind,
            payeeName: piece.payeeName,
            accountName: transaction.account_name,
          },
        ];
      });
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const cashBalance = live
    .filter(account => account.on_budget && !account.closed)
    .reduce((sum, account) => sum + account.balance, 0);

  return {
    since,
    cashBalance: dollars(cashBalance),
    accountCount: live.filter(account => account.on_budget && !account.closed).length,
    transactions: movements,
  };
}
