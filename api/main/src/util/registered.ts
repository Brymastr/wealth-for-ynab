import { Account, TransactionDetail } from 'ynab';

/** An account, trimmed down to what the contribution room page needs. Balances are in the budget's currency. */
export interface RegisteredAccount {
  id: string;
  name: string;
  /** YNAB's account type, such as checking, savings or otherAsset. */
  type: string;
  onBudget: boolean;
  closed: boolean;
  balance: number;
}

/**
 * Money moving into or out of an account. A split transaction becomes one movement for each of its parts,
 * because each part can be a transfer to a different account.
 */
export interface RegisteredTransaction {
  id: string;
  date: string;
  amount: number;
  accountId: string;
  transferAccountId: string | null;
  payeeName: string | null;
  memo: string | null;
}

export interface RegisteredResponse {
  accounts: RegisteredAccount[];
  /** The accounts whose transactions were asked for, so the web app knows what it has. */
  accountIds: string[];
  transactions: RegisteredTransaction[];
}

/** The most accounts one request can ask transactions for. Each one is a call to YNAB. */
export const MAX_ACCOUNTS = 20;

const dollars = (milliunits: number) => +(milliunits / 1000).toFixed(2);

export function toRegisteredAccounts(accounts: Account[]): RegisteredAccount[] {
  return accounts
    .filter(account => !account.deleted)
    .map(account => ({
      id: account.id,
      name: account.name,
      type: String(account.type),
      onBudget: account.on_budget,
      closed: account.closed,
      balance: dollars(account.balance),
    }));
}

export function toRegisteredTransactions(transactions: TransactionDetail[]): RegisteredTransaction[] {
  return transactions
    .filter(transaction => !transaction.deleted)
    .flatMap(transaction => {
      const parts = (transaction.subtransactions ?? []).filter(part => !part.deleted);
      if (parts.length === 0) {
        return [
          {
            id: transaction.id,
            date: transaction.date,
            amount: dollars(transaction.amount),
            accountId: transaction.account_id,
            transferAccountId: transaction.transfer_account_id ?? null,
            payeeName: transaction.payee_name ?? null,
            memo: transaction.memo ?? null,
          },
        ];
      }
      return parts.map(part => ({
        id: part.id,
        date: transaction.date,
        amount: dollars(part.amount),
        accountId: transaction.account_id,
        transferAccountId: part.transfer_account_id ?? null,
        payeeName: part.payee_name ?? transaction.payee_name ?? null,
        memo: part.memo ?? transaction.memo ?? null,
      }));
    })
    .filter(transaction => transaction.amount !== 0)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * The account ids from a comma-separated query value, kept only if they are accounts in this budget.
 * Unknown ids are dropped rather than sent to YNAB.
 */
export function pickAccountIds(query: string | undefined, accounts: RegisteredAccount[]): string[] {
  if (!query) return [];
  const known = new Set(accounts.map(({ id }) => id));
  const ids = [...new Set(query.split(',').map(id => id.trim()))].filter(id => known.has(id));
  if (ids.length > MAX_ACCOUNTS) throw { code: 400, message: `Ask for ${MAX_ACCOUNTS} accounts or fewer` };
  return ids;
}
