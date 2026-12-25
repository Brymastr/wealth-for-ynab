import { Account, CategoryGroupWithCategories, TransactionDetail } from 'ynab';
import {
  UNCATEGORIZED,
  monthRange,
  parseValetCpi,
  readyToAssignIds,
  toStatsAccounts,
  toStatsCategories,
  toStatsMonths,
} from './stats';
import { parseStatsSettings } from './statsSettings';

const groups = [
  {
    id: 'internal',
    name: 'Internal Master Category',
    hidden: false,
    deleted: false,
    categories: [
      { id: 'rta', name: 'Inflow: Ready to Assign', hidden: false, deleted: false },
      { id: 'uncat', name: 'Uncategorized', hidden: false, deleted: false },
    ],
  },
  {
    id: 'bills',
    name: 'Bills',
    hidden: false,
    deleted: false,
    categories: [
      { id: 'rent', name: 'Rent', hidden: false, deleted: false },
      { id: 'old', name: 'Old', hidden: false, deleted: true },
    ],
  },
  {
    id: 'fun',
    name: 'Fun',
    hidden: true,
    deleted: false,
    categories: [{ id: 'games', name: 'Games', hidden: false, deleted: false }],
  },
] as unknown as CategoryGroupWithCategories[];

const accounts = toStatsAccounts([
  { id: 'chequing', name: 'Chequing', type: 'checking', on_budget: true, closed: false, balance: 1000000 },
  { id: 'visa', name: 'Visa', type: 'creditCard', on_budget: true, closed: false, balance: -200000 },
  { id: 'tfsa', name: 'TFSA', type: 'otherAsset', on_budget: false, closed: false, balance: 5000000 },
  {
    id: 'mortgage',
    name: 'Mortgage',
    type: 'mortgage',
    on_budget: true,
    closed: false,
    balance: -300000000,
    debt_interest_rates: { '2023-01-01': 5250, '2025-06-01': 4790 },
    debt_minimum_payments: { '2023-01-01': 1800000 },
  },
  { id: 'gone', name: 'Gone', type: 'checking', on_budget: true, closed: true, balance: 0, deleted: true },
] as unknown as Account[]);

function transaction(overrides: Partial<TransactionDetail>): TransactionDetail {
  return {
    id: 't',
    date: '2026-01-05',
    amount: -100000,
    account_id: 'chequing',
    payee_name: 'Shop',
    category_id: 'rent',
    transfer_account_id: null,
    deleted: false,
    subtransactions: [],
    ...overrides,
  } as TransactionDetail;
}

describe('toStatsAccounts', () => {
  test('converts money, drops deleted accounts and reads the latest loan terms', () => {
    expect(accounts.map(({ id }) => id)).toEqual(['chequing', 'visa', 'tfsa', 'mortgage']);
    const mortgage = accounts.find(({ id }) => id === 'mortgage');
    expect(mortgage).toMatchObject({ balance: -300000, interestRate: 4.79, minimumPayment: 1800 });
    expect(accounts[0]).toMatchObject({ balance: 1000, interestRate: null, minimumPayment: null });
  });
});

describe('categories', () => {
  test('leaves out internal and deleted categories and marks hidden groups', () => {
    expect(toStatsCategories(groups)).toEqual([
      { id: 'rent', name: 'Rent', groupName: 'Bills', hidden: false },
      { id: 'games', name: 'Games', groupName: 'Fun', hidden: true },
    ]);
  });

  test('finds Ready to Assign', () => {
    expect([...readyToAssignIds(groups)]).toEqual(['rta']);
  });
});

describe('monthRange', () => {
  test('crosses a year', () => {
    expect(monthRange('2025-11', '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });
});

describe('toStatsMonths', () => {
  const today = new Date('2026-03-10T12:00:00Z');
  const transactions = [
    transaction({ id: 'start', date: '2026-01-01', amount: 500000, category_id: 'rta', payee_name: 'Starting Balance' }),
    transaction({ id: 'pay', date: '2026-01-15', amount: 4000000, category_id: 'rta', payee_name: 'Employer' }),
    transaction({ id: 'rent', date: '2026-01-20', amount: -2000000, category_id: 'rent' }),
    transaction({ id: 'refund', date: '2026-01-22', amount: 50000, category_id: 'rent' }),
    transaction({ id: 'odd', date: '2026-01-23', amount: -10000, category_id: null }),
    // card payment: on-budget to on-budget, not spending
    transaction({ id: 'card', date: '2026-01-25', amount: -300000, category_id: null, transfer_account_id: 'visa' }),
    transaction({
      id: 'card-in',
      date: '2026-01-25',
      amount: 300000,
      account_id: 'visa',
      category_id: null,
      transfer_account_id: 'chequing',
    }),
    // a split: part spending, part into the TFSA
    transaction({
      id: 'split',
      date: '2026-02-01',
      amount: -1500000,
      category_id: null,
      subtransactions: [
        { id: 's1', amount: -500000, category_id: 'games', deleted: false },
        { id: 's2', amount: -1000000, category_id: 'rent', transfer_account_id: 'tfsa', deleted: false },
      ],
    } as Partial<TransactionDetail>),
    // the TFSA side of that transfer and a gain, off budget
    transaction({ id: 'tfsa-in', date: '2026-02-01', amount: 1000000, account_id: 'tfsa', category_id: null }),
    transaction({ id: 'gain', date: '2026-02-28', amount: 25000, account_id: 'tfsa', category_id: null }),
    transaction({ id: 'deleted', date: '2026-02-03', amount: -9999000, deleted: true }),
  ];

  const months = toStatsMonths(transactions, accounts, groups, today);

  test('runs from the first transaction to this month', () => {
    expect(months.map(({ month }) => month)).toEqual(['2026-01', '2026-02', '2026-03']);
  });

  test('counts income, leaving out starting balances', () => {
    expect(months[0].income).toBe(4000);
  });

  test('nets refunds against spending and keeps uncategorized spending', () => {
    expect(months[0].spending).toEqual({ rent: 1950, [UNCATEGORIZED]: 10 });
  });

  test('splits are counted part by part, and transfers to tracking accounts are saving', () => {
    expect(months[1].spending).toEqual({ games: 500 });
    expect(months[1].savedToTracking).toBe(1000);
    expect(months[0].savedToTracking).toBe(0);
  });

  test('end-of-month balances carry forward', () => {
    expect(months[0].balances).toEqual({ chequing: 2240, visa: 300 });
    expect(months[1].balances).toMatchObject({ chequing: 740, visa: 300, tfsa: 1025 });
    expect(months[2].balances).toEqual(months[1].balances);
  });
});

describe('parseValetCpi', () => {
  test('reads observations and skips bad ones', () => {
    const cpi = parseValetCpi({
      observations: [
        { d: '2026-02-01', V41690973: { v: '171.0' } },
        { d: '2026-01-01', V41690973: { v: '170.4' } },
        { d: '2026-03-01', V41690973: { v: '' } },
        { d: 'nope', V41690973: { v: '1' } },
      ],
    });
    expect(cpi?.observations).toEqual([
      { month: '2026-01', value: 170.4 },
      { month: '2026-02', value: 171 },
    ]);
    expect(cpi?.seriesId).toBe('V41690973');
  });

  test('returns null for anything else', () => {
    expect(parseValetCpi(null)).toBeNull();
    expect(parseValetCpi({ observations: [] })).toBeNull();
    expect(parseValetCpi('<html>')).toBeNull();
  });
});

describe('parseStatsSettings', () => {
  test('keeps valid settings', () => {
    expect(
      parseStatsSettings({
        accountGroups: { 'abc-1': 'property' },
        debts: { 'abc-2': { rate: 19.99, minimumPayment: 50 } },
        extraPayment: 200,
        sneaky: 'dropped',
      }),
    ).toEqual({
      accountGroups: { 'abc-1': 'property' },
      debts: { 'abc-2': { rate: 19.99, minimumPayment: 50 } },
      extraPayment: 200,
    });
  });

  test('fills defaults', () => {
    expect(parseStatsSettings({})).toEqual({ accountGroups: {}, debts: {}, extraPayment: 0 });
  });

  test('refuses bad values', () => {
    expect(() => parseStatsSettings({ accountGroups: { a: 'yacht' } })).toThrow();
    expect(() => parseStatsSettings({ debts: { a: { rate: 400 } } })).toThrow();
    expect(() => parseStatsSettings({ accountGroups: { 'bad id!': 'cash' } })).toThrow();
    expect(() => parseStatsSettings({ extraPayment: -1 })).toThrow();
    expect(() => parseStatsSettings([])).toThrow();
  });
});
