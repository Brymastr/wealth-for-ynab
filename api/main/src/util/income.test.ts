import { Account, TransactionDetail } from 'ynab';
import { toIncomeTransactions } from './income';

function account(id: string, on_budget: boolean): Account {
  return { id, name: id, on_budget } as Account;
}

function transaction(overrides: Partial<TransactionDetail>): TransactionDetail {
  return {
    id: 't',
    date: '2026-01-02',
    amount: 1000000,
    memo: null,
    account_id: 'chequing',
    account_name: 'Chequing',
    payee_id: 'employer',
    payee_name: 'Employer',
    transfer_account_id: null,
    deleted: false,
    subtransactions: [],
    ...overrides,
  } as TransactionDetail;
}

describe('toIncomeTransactions', () => {
  const accounts = [account('chequing', true), account('brokerage', false)];

  test('keeps inflows into on-budget accounts and converts milliunits', () => {
    const input = [transaction({ id: '1', amount: 2500000, memo: 'ESPP' })];

    expect(toIncomeTransactions(input, accounts)).toStrictEqual([
      {
        id: '1',
        date: '2026-01-02',
        amount: 2500.0,
        payeeId: 'employer',
        payeeName: 'Employer',
        accountId: 'chequing',
        accountName: 'Chequing',
        memo: 'ESPP',
      },
    ]);
  });

  test('leaves out outflows, transfers, deleted rows and tracking accounts', () => {
    const input = [
      transaction({ id: 'outflow', amount: -50000 }),
      transaction({ id: 'transfer', transfer_account_id: 'savings' }),
      transaction({ id: 'deleted', deleted: true }),
      transaction({ id: 'tracking', account_id: 'brokerage' }),
      transaction({ id: 'zero', amount: 0 }),
    ];

    expect(toIncomeTransactions(input, accounts)).toStrictEqual([]);
  });

  test('sorts oldest first', () => {
    const input = [
      transaction({ id: 'b', date: '2026-02-01' }),
      transaction({ id: 'a', date: '2026-01-01' }),
    ];

    expect(toIncomeTransactions(input, accounts).map(({ id }) => id)).toStrictEqual(['a', 'b']);
  });
});
