import { Account, TransactionDetail } from 'ynab';
import { MAX_ACCOUNTS, pickAccountIds, toRegisteredAccounts, toRegisteredTransactions } from './registered';

function transaction(overrides: Partial<TransactionDetail>): TransactionDetail {
  return {
    id: 't',
    date: '2026-01-02',
    amount: 500000,
    memo: null,
    account_id: 'tfsa',
    account_name: 'TFSA',
    payee_id: null,
    payee_name: 'Transfer : Chequing',
    transfer_account_id: 'chequing',
    deleted: false,
    subtransactions: [],
    ...overrides,
  } as TransactionDetail;
}

describe('toRegisteredAccounts', () => {
  test('trims accounts, converts milliunits and drops deleted ones', () => {
    const accounts = [
      {
        id: 'a',
        name: 'TFSA',
        type: 'otherAsset',
        on_budget: false,
        closed: false,
        balance: 1234560,
        deleted: false,
      },
      { id: 'b', name: 'Old', type: 'savings', on_budget: true, closed: true, balance: 0, deleted: true },
    ] as unknown as Account[];
    expect(toRegisteredAccounts(accounts)).toStrictEqual([
      { id: 'a', name: 'TFSA', type: 'otherAsset', onBudget: false, closed: false, balance: 1234.56 },
    ]);
  });
});

describe('toRegisteredTransactions', () => {
  test('keeps transfers and other movements, in date order, in dollars', () => {
    const input = [
      transaction({ id: '2', date: '2026-02-01', amount: -250000, transfer_account_id: 'chequing' }),
      transaction({
        id: '1',
        date: '2026-01-01',
        amount: 12340,
        transfer_account_id: null,
        payee_name: 'Interest',
      }),
    ];
    expect(toRegisteredTransactions(input)).toStrictEqual([
      {
        id: '1',
        date: '2026-01-01',
        amount: 12.34,
        accountId: 'tfsa',
        transferAccountId: null,
        payeeName: 'Interest',
        memo: null,
      },
      {
        id: '2',
        date: '2026-02-01',
        amount: -250,
        accountId: 'tfsa',
        transferAccountId: 'chequing',
        payeeName: 'Transfer : Chequing',
        memo: null,
      },
    ]);
  });

  test('drops deleted and zero transactions', () => {
    const input = [transaction({ id: '1', deleted: true }), transaction({ id: '2', amount: 0 })];
    expect(toRegisteredTransactions(input)).toStrictEqual([]);
  });

  test('splits a split transaction into its parts, each with its own transfer', () => {
    const input = [
      transaction({
        id: 'split',
        amount: 700000,
        transfer_account_id: null,
        payee_name: 'Payroll',
        memo: 'Group plan',
        subtransactions: [
          {
            id: 's1',
            amount: 500000,
            transfer_account_id: 'chequing',
            payee_name: null,
            memo: null,
            deleted: false,
          },
          {
            id: 's2',
            amount: 200000,
            transfer_account_id: null,
            payee_name: 'Employer',
            memo: 'Match',
            deleted: false,
          },
          {
            id: 's3',
            amount: 100000,
            transfer_account_id: null,
            payee_name: null,
            memo: null,
            deleted: true,
          },
        ] as TransactionDetail['subtransactions'],
      }),
    ];
    expect(toRegisteredTransactions(input)).toStrictEqual([
      {
        id: 's1',
        date: '2026-01-02',
        amount: 500,
        accountId: 'tfsa',
        transferAccountId: 'chequing',
        payeeName: 'Payroll',
        memo: 'Group plan',
      },
      {
        id: 's2',
        date: '2026-01-02',
        amount: 200,
        accountId: 'tfsa',
        transferAccountId: null,
        payeeName: 'Employer',
        memo: 'Match',
      },
    ]);
  });
});

describe('pickAccountIds', () => {
  const accounts = toRegisteredAccounts([
    { id: 'a', name: 'A', type: 'savings', on_budget: true, closed: false, balance: 0, deleted: false },
    { id: 'b', name: 'B', type: 'savings', on_budget: true, closed: false, balance: 0, deleted: false },
  ] as unknown as Account[]);

  test('no query means no accounts', () => {
    expect(pickAccountIds(undefined, accounts)).toStrictEqual([]);
    expect(pickAccountIds('', accounts)).toStrictEqual([]);
  });

  test('keeps known ids once and drops unknown ones', () => {
    expect(pickAccountIds('a, b,a,zzz', accounts)).toStrictEqual(['a', 'b']);
  });

  test('refuses too many accounts', () => {
    const many = Array.from({ length: MAX_ACCOUNTS + 1 }, (_, i) => ({ id: `x${i}` }));
    const manyAccounts = many.map(({ id }) => ({ ...accounts[0], id }));
    expect(() => pickAccountIds(many.map(({ id }) => id).join(','), manyAccounts)).toThrow();
  });
});
