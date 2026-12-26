import type { ClassifiedIncome } from '@/types';
import type { Cpi, StatsAccount, StatsMonth } from '@/statsTypes';
import {
  accountGroups,
  categorySeries,
  categoryTrends,
  defaultReviewYear,
  emptyStatsSettings,
  fullMonths,
  guessGroup,
  incomeStability,
  netWorthBreakdown,
  realNetWorth,
  runway,
  savingsRates,
  savingsSummary,
  stabilityLabel,
  yearInReview,
} from './stats';

const account = (id: string, type: string, name = id, balance = 0): StatsAccount => ({
  id,
  name,
  type,
  onBudget: ['checking', 'savings', 'creditCard'].includes(type),
  closed: false,
  balance,
  interestRate: null,
  minimumPayment: null,
});

const month = (key: string, income: number, spending: Record<string, number>, balances = {}): StatsMonth => ({
  month: key,
  income,
  spending,
  savedToTracking: 0,
  balances,
});

/** Months from Jan 2025 to Mar 2026, each with $5,000 income and $3,000 rent + groceries. */
function history(): StatsMonth[] {
  const months: StatsMonth[] = [];
  for (let i = 0; i < 15; i++) {
    const year = 2025 + Math.floor(i / 12);
    const key = `${year}-${String((i % 12) + 1).padStart(2, '0')}`;
    // groceries jump in the last three full months (Dec 2025 to Feb 2026)
    const groceries = i >= 11 && i <= 13 ? 800 : 500;
    months.push(month(key, 5000, { rent: 2500, groceries }, { chq: 1000 * (i + 1), visa: -500 }));
  }
  return months;
}

const today = new Date(2026, 2, 10); // Mar 10, 2026

describe('account groups', () => {
  test('guesses from type and name', () => {
    expect(guessGroup(account('a', 'checking'))).toBe('cash');
    expect(guessGroup(account('a', 'creditCard'))).toBe('debt');
    expect(guessGroup(account('a', 'otherAsset', 'Wealthsimple TFSA'))).toBe('registered');
    expect(guessGroup(account('a', 'otherAsset', 'House'))).toBe('property');
    expect(guessGroup(account('a', 'otherAsset', 'Brokerage'))).toBe('investments');
  });

  test('picks win over room types, which win over guesses', () => {
    const accounts = [account('a', 'otherAsset', 'Brokerage'), account('b', 'otherAsset', 'Brokerage 2')];
    const settings = { ...emptyStatsSettings(), accountGroups: { a: 'exclude' as const } };
    expect(accountGroups(accounts, settings, { a: 'tfsa', b: 'rrsp' })).toEqual({
      a: 'exclude',
      b: 'registered',
    });
  });
});

describe('savings rate', () => {
  const months = history();

  test('monthly rate and 12-month line', () => {
    const rates = savingsRates(months);
    expect(rates[0]).toMatchObject({ income: 5000, spending: 3000, kept: 2000, rate: 0.4, rolling: null });
    expect(rates[11].rolling).toBeCloseTo((12 * 5000 - 11 * 3000 - 3300) / 60000);
  });

  test('a month with no income has no rate', () => {
    expect(savingsRates([month('2026-01', 0, { rent: 100 })])[0].rate).toBeNull();
  });

  test('summary leaves out the current month', () => {
    expect(fullMonths(months, today)).toHaveLength(14);
    const summary = savingsSummary(months, today);
    expect(summary.last12Months).toBe(12);
    // Mar 2025 to Feb 2026: nine $3,000 months and three $3,300 months
    expect(summary.last12).toBeCloseTo((60000 - 9 * 3000 - 3 * 3300) / 60000);
    expect(summary.yearBefore).toBeNull();
  });
});

describe('net worth breakdown', () => {
  test('sums balances by group and leaves out excluded accounts', () => {
    const rows = netWorthBreakdown(
      [month('2026-01', 0, {}, { chq: 100, visa: -40, house: 5000, skip: 999 })],
      { chq: 'cash', visa: 'debt', house: 'property', skip: 'exclude' },
    );
    expect(rows[0]).toEqual({
      month: '2026-01',
      cash: 100,
      investments: 0,
      registered: 0,
      property: 5000,
      debt: -40,
      total: 5060,
    });
  });
});

describe('spending trends', () => {
  test('flags categories creeping up against their usual', () => {
    const result = categoryTrends(
      history(),
      [{ id: 'groceries', name: 'Groceries', groupName: 'Food', hidden: false }],
      today,
    );
    expect(result?.recentMonths).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(result?.baselineMonths).toHaveLength(11);
    const groceries = result?.trends.find(({ id }) => id === 'groceries');
    expect(groceries).toMatchObject({
      name: 'Groceries',
      recent: 800,
      usual: 500,
      change: 300,
      creeping: true,
    });
    expect(result?.trends.find(({ id }) => id === 'rent')?.creeping).toBe(false);
  });

  test('needs some history', () => {
    expect(categoryTrends(history().slice(0, 4), [], new Date(2025, 4, 2))).toBeNull();
  });

  test('series has a 12-month average once there are 12 months', () => {
    const series = categorySeries(history(), 'groceries', today);
    expect(series[10].average).toBeNull();
    expect(series[11].average).toBeCloseTo((11 * 500 + 800) / 12);
  });
});

describe('year in review', () => {
  const months = history();
  const groups = { chq: 'cash' as const, visa: 'debt' as const };

  test('reviews a year from last December', () => {
    const review = yearInReview(months, groups, [], 2026, today);
    expect(review).toMatchObject({
      soFar: true,
      startMonth: '2025-12',
      throughMonth: '2026-02',
      startWorth: 11500,
      endWorth: 13500,
      change: 2000,
      income: 10000,
    });
    expect(review?.topCategories[0]).toMatchObject({ id: 'rent', spent: 5000 });
    expect(review?.bestMonth).toEqual({ month: '2026-01', change: 1000 });
  });

  test('a plan that started mid-year starts from its first month', () => {
    const review = yearInReview(months, groups, [], 2025, today);
    expect(review?.startMonth).toBe('2025-01');
    expect(review?.change).toBe(11000);
    expect(review?.biggestSpendingMonth?.month).toBe('2025-12');
  });

  test('January shows last year', () => {
    expect(defaultReviewYear(months, new Date(2026, 0, 5))).toBe(2025);
    expect(defaultReviewYear(months, today)).toBe(2026);
  });
});

describe('runway', () => {
  test('cash over recent spending', () => {
    const accounts = [
      account('chq', 'checking', 'Chequing', 12000),
      account('visa', 'creditCard', 'Visa', -2000),
    ];
    const result = runway(history(), accounts, { chq: 'cash', visa: 'debt' }, today);
    expect(result?.monthlySpending).toBe(3150);
    expect(result?.months).toBeCloseTo(12000 / 3150);
    expect(result?.monthsAfterCards).toBeCloseTo(10000 / 3150);
    expect(result?.history[0].months).toBeNull();
    expect(result?.history[2].months).toBeCloseTo(3000 / 3000);
  });
});

describe('income stability', () => {
  const pay = (
    date: string,
    amount: number,
    kind: ClassifiedIncome['kind'] = 'regular',
  ): ClassifiedIncome => ({
    id: date,
    date,
    amount,
    payeeId: 'job',
    payeeName: 'Job',
    accountId: 'chq',
    accountName: 'Chequing',
    memo: null,
    kind,
    payday: date,
  });

  test('separates bonuses and RSU extra from base pay', () => {
    const deposits = [
      pay('2026-01-02', 2000),
      pay('2026-01-16', 2000),
      pay('2026-01-30', 2000, 'bonus'),
      pay('2026-02-13', 3000, 'rsu'),
      pay('2026-02-27', 2000),
      pay('2026-03-13', 2000), // this month, left out
    ];
    const result = incomeStability(deposits, today);
    expect(result?.months).toEqual([
      { month: '2026-01', base: 4000, variable: 2000 },
      { month: '2026-02', base: 4000, variable: 1000 },
    ]);
    expect(result?.averageBase).toBe(4000);
    expect(result?.baseVariation).toBeNull();
    // the RSU cheque counts its usual $2,000, so every paycheque is the same
    expect(result?.paychequeVariation).toBe(0);
    expect(result?.label).toBe('Very steady');
  });

  test('labels', () => {
    expect(stabilityLabel(0.01)).toBe('Very steady');
    expect(stabilityLabel(0.2)).toBe('Uneven');
  });
});

describe('real net worth', () => {
  const cpi: Cpi = {
    seriesId: 'V41690973',
    label: 'CPI',
    source: 'test',
    sourceUrl: '',
    observations: [
      { month: '2025-01', value: 100 },
      { month: '2026-01', value: 110 },
    ],
  };

  test('puts net worth in the latest CPI month’s dollars', () => {
    const worth = Array.from({ length: 14 }, (_, i) => ({
      month: i < 12 ? `2025-${String(i + 1).padStart(2, '0')}` : `2026-${String(i - 11).padStart(2, '0')}`,
      worth: 1000,
    }));
    const result = realNetWorth(worth, cpi);
    expect(result?.baseMonth).toBe('2026-01');
    expect(result?.months[0].real).toBeCloseTo(1100);
    expect(result?.months[13].real).toBeCloseTo(1000);
    expect(result?.nominalGrowth12).toBe(0);
    expect(result?.realGrowth12).toBeCloseTo(-1 / 11);
    expect(result?.inflation12).toBeCloseTo(0.1);
  });

  test('needs CPI', () => {
    expect(realNetWorth([{ month: '2026-01', worth: 1 }], null)).toBeNull();
  });
});
