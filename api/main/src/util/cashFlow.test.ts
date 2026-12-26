import { Account, TransactionDetail } from 'ynab';
import { historyStart, toCashFlow } from './cashFlow';

const accounts = [
  { id: 'chq', name: 'Chequing', on_budget: true, closed: false, balance: 4500000, deleted: false },
  { id: 'visa', name: 'Visa', on_budget: true, closed: false, balance: -1200000, deleted: false },
  { id: 'old', name: 'Old savings', on_budget: true, closed: true, balance: 0, deleted: false },
  { id: 'tfsa', name: 'TFSA', on_budget: false, closed: false, balance: 9000000, deleted: false },
  { id: 'gone', name: 'Deleted', on_budget: true, closed: false, balance: 7000000, deleted: true },
] as unknown as Account[];

function transaction(overrides: Partial<TransactionDetail>): TransactionDetail {
  return {
    id: 't',
    date: '2026-05-02',
    amount: -50000,
    memo: null,
    account_id: 'chq',
    account_name: 'Chequing',
    payee_id: null,
    payee_name: 'Grocer',
    transfer_account_id: null,
    deleted: false,
    subtransactions: [],
    ...overrides,
  } as TransactionDetail;
}

describe('historyStart', () => {
  test('goes back 24 months to the first of the month', () => {
    expect(historyStart(new Date(Date.UTC(2026, 11, 25)))).toBe('2024-12-01');
  });
});

describe('toCashFlow', () => {
  test('sorts money into income, spending and saving, and leaves out transfers between cash accounts', () => {
    const result = toCashFlow(
      [
        transaction({ id: 'pay', amount: 3500000, payee_name: 'Employer' }),
        transaction({ id: 'food', amount: -82450 }),
        transaction({ id: 'tfsa', amount: -500000, transfer_account_id: 'tfsa', payee_name: 'Transfer : TFSA' }),
        transaction({ id: 'card', amount: -900000, transfer_account_id: 'visa', payee_name: 'Transfer : Visa' }),
        transaction({ id: 'start', amount: 100000, payee_name: 'Starting Balance' }),
        transaction({ id: 'old', date: '2023-01-01' }),
        transaction({ id: 'deleted', deleted: true }),
        transaction({ id: 'tracking', account_id: 'tfsa', amount: 20000 }),
      ],
      accounts,
      '2025-01-01',
    );
    expect(result.transactions.map(({ id, kind, amount }) => [id, kind, amount])).toStrictEqual([
      ['pay', 'income', 3500],
      ['food', 'spending', -82.45],
      ['tfsa', 'saving', -500],
    ]);
    expect(result.cashBalance).toBe(3300);
    expect(result.accountCount).toBe(2);
    expect(result.since).toBe('2025-01-01');
  });

  test('splits a split transaction into its parts', () => {
    const result = toCashFlow(
      [
        transaction({
          id: 'split',
          amount: -600000,
          payee_name: 'Split',
          subtransactions: [
            { id: 'a', amount: -100000, transfer_account_id: null, deleted: false },
            { id: 'b', amount: -500000, transfer_account_id: 'tfsa', payee_name: 'Transfer : TFSA', deleted: false },
          ] as TransactionDetail['subtransactions'],
        }),
      ],
      accounts,
      '2025-01-01',
    );
    expect(result.transactions.map(({ id, kind, payeeName }) => [id, kind, payeeName])).toStrictEqual([
      ['a', 'spending', 'Split'],
      ['b', 'saving', 'Transfer : TFSA'],
    ]);
  });
});
