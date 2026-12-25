import type { StatsAccount } from '@/statsTypes';
import { emptyStatsSettings } from './stats';
import { debtRows, guessMinimumPayment, payoffOrder, simulatePayoff, type Debt } from './debt';

const debt = (id: string, balance: number, rate: number, minimumPayment: number): Debt => ({
  id,
  name: id,
  type: 'creditCard',
  balance,
  rate,
  minimumPayment,
});

describe('payoff', () => {
  const debts = [debt('card', 3000, 20, 90), debt('car', 10000, 6, 300), debt('small', 500, 10, 25)];

  test('orders by rate or by balance', () => {
    expect(payoffOrder(debts, 'avalanche').map(({ id }) => id)).toEqual(['card', 'small', 'car']);
    expect(payoffOrder(debts, 'snowball').map(({ id }) => id)).toEqual(['small', 'card', 'car']);
  });

  test('avalanche pays less interest, snowball clears a debt sooner', () => {
    const avalanche = simulatePayoff(debts, 200, 'avalanche');
    const snowball = simulatePayoff(debts, 200, 'snowball');
    expect(avalanche.months).not.toBeNull();
    expect(avalanche.totalInterest).toBeLessThanOrEqual(snowball.totalInterest);
    expect(snowball.payoffs[0].debtId).toBe('small');
    expect(snowball.payoffs[0].month).toBeLessThan(avalanche.payoffs.find(p => p.debtId === 'small')!.month);
    expect(avalanche.owed[avalanche.owed.length - 1]).toBe(0);
  });

  test('a loan with no interest pays off on schedule', () => {
    const plan = simulatePayoff([debt('a', 1000, 0, 100)], 0, 'avalanche');
    expect(plan.months).toBe(10);
    expect(plan.totalInterest).toBe(0);
  });

  test('payments below the interest never finish', () => {
    expect(simulatePayoff([debt('a', 10000, 24, 100)], 0, 'avalanche').months).toBeNull();
  });
});

describe('debt rows', () => {
  const account = (overrides: Partial<StatsAccount>): StatsAccount => ({
    id: 'x',
    name: 'X',
    type: 'creditCard',
    onBudget: true,
    closed: false,
    balance: -2000,
    interestRate: null,
    minimumPayment: null,
    ...overrides,
  });

  test('uses entered terms, then YNAB’s, then a guess', () => {
    const accounts = [
      account({ id: 'card' }),
      account({ id: 'loan', type: 'autoLoan', balance: -9000, interestRate: 6.5, minimumPayment: 350 }),
      account({ id: 'paid', balance: 0 }),
      account({ id: 'asset', type: 'checking', balance: -10 }),
    ];
    const settings = { ...emptyStatsSettings(), debts: { card: { rate: 19.99, minimumPayment: null } } };
    const rows = debtRows(accounts, settings);
    expect(rows.map(({ account }) => account.id)).toEqual(['loan', 'card']);
    expect(rows[0]).toMatchObject({ rate: 6.5, minimumPayment: 350, rateFrom: 'ynab', paymentFrom: 'ynab' });
    expect(rows[1]).toMatchObject({ rate: 19.99, minimumPayment: 60, rateFrom: 'you', paymentFrom: 'guess' });
  });

  test('guessed minimum', () => {
    expect(guessMinimumPayment(100)).toBe(25);
    expect(guessMinimumPayment(10)).toBe(10);
    expect(guessMinimumPayment(5000)).toBe(150);
  });
});
