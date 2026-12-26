import type { CashFlowData, CashFlowTransaction } from '@/types';
import {
  balanceHistory,
  forecastCashFlow,
  fullMonths,
  historyStatus,
  oneOffThreshold,
  percentile,
  totalsByMonth,
} from './cashFlow';

const today = new Date(2026, 11, 15, 12);
let id = 0;
const t = (date: string, amount: number, kind: CashFlowTransaction['kind'], payeeName = 'Payee') => ({
  id: `t${id++}`,
  date,
  amount,
  kind,
  payeeName,
  accountName: 'Chequing',
});

/** A steady plan: $5,000 in and $4,000 out every month since `start` (YYYY-MM), and this month so far. */
function steady(start: string, cashBalance = 10000, extra: CashFlowTransaction[] = []): CashFlowData {
  const transactions: CashFlowTransaction[] = [];
  const [year, month] = start.split('-').map(Number);
  for (
    let date = new Date(Date.UTC(year, month - 1, 1));
    date <= today;
    date.setUTCMonth(date.getUTCMonth() + 1)
  ) {
    const ym = date.toISOString().substring(0, 7);
    transactions.push(t(`${ym}-02`, 5000, 'income', 'Employer'));
    if (`${ym}-20` <= '2026-12-15') transactions.push(t(`${ym}-20`, -4000, 'spending', 'Rent and things'));
  }
  transactions.push(...extra);
  transactions.sort((a, b) => (a.date < b.date ? -1 : 1));
  return { since: '2024-12-01', cashBalance, accountCount: 1, transactions };
}

describe('fullMonths', () => {
  test('leaves out this month', () => {
    const months = fullMonths(steady('2026-07'), today);
    expect(months).toStrictEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
  });

  test('leaves out a first month that started late', () => {
    const data = steady('2026-08');
    data.transactions = data.transactions.filter(({ date }) => date !== '2026-08-02');
    expect(fullMonths(data, today)).toStrictEqual(['2026-09', '2026-10', '2026-11']);
  });

  test('keeps the first month when history reaches back to the start of the window', () => {
    const months = fullMonths(steady('2024-12'), today);
    expect(months[0]).toBe('2024-12');
    expect(months).toHaveLength(24);
  });

  test('is empty with no transactions', () => {
    expect(
      fullMonths({ since: '2024-12-01', cashBalance: 0, accountCount: 0, transactions: [] }, today),
    ).toEqual([]);
  });
});

describe('totalsByMonth', () => {
  test('adds up each kind and the net', () => {
    const totals = totalsByMonth(
      [
        t('2026-11-01', 5000, 'income'),
        t('2026-11-03', -1200.5, 'spending'),
        t('2026-11-04', -500, 'saving'),
      ],
      ['2026-11'],
    );
    expect(totals).toStrictEqual([
      { month: '2026-11', income: 5000, spending: -1200.5, saving: -500, net: 3299.5 },
    ]);
  });
});

describe('historyStatus', () => {
  test('needs three full months, and a year for a settled cone', () => {
    expect(historyStatus(2)).toBe('not-enough');
    expect(historyStatus(3)).toBe('short');
    expect(historyStatus(11)).toBe('short');
    expect(historyStatus(12)).toBe('full');
  });
});

describe('oneOffThreshold', () => {
  test('is one and a half typical months of income, at least $2,500', () => {
    const month = (income: number) => ({ month: 'x', income, spending: 0, saving: 0, net: income });
    expect(oneOffThreshold([month(8000), month(9000), month(10000)])).toBe(13500);
    expect(oneOffThreshold([month(500)])).toBe(2500);
  });
});

describe('percentile', () => {
  test('reads between neighbours', () => {
    expect(percentile([0, 10, 20, 30, 40], 0.5)).toBe(20);
    expect(percentile([0, 10], 0.25)).toBe(2.5);
  });
});

describe('balanceHistory', () => {
  test('works the month-end balances back from today', () => {
    const history = balanceHistory(steady('2026-09', 10000), today);
    // December so far: +5000, so November ended at 5000; each month before netted +1000
    expect(history.slice(-4)).toStrictEqual([
      { date: '2026-09-30', month: '2026-09', balance: 3000 },
      { date: '2026-10-31', month: '2026-10', balance: 4000 },
      { date: '2026-11-30', month: '2026-11', balance: 5000 },
      { date: '2026-12-15', month: '2026-12', balance: 10000 },
    ]);
  });
});

describe('forecastCashFlow', () => {
  test('gives no forecast with under three full months', () => {
    const forecast = forecastCashFlow(steady('2026-10'), { horizon: 6, today });
    expect(forecast.status).toBe('not-enough');
    expect(forecast.months).toHaveLength(2);
    expect(forecast.balance).toEqual([]);
  });

  test('a steady plan grows by its net each month, with no spread', () => {
    const forecast = forecastCashFlow(steady('2025-06'), { horizon: 3, today, simulations: 200 });
    expect(forecast.status).toBe('full');
    expect(forecast.typical).toStrictEqual({ income: 5000, spending: -4000, saving: 0, net: 1000 });
    // today, the end of December (half a month left), then three months
    expect(forecast.balance.map(({ month }) => month)).toStrictEqual([
      '2026-12',
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
    ]);
    const march = forecast.balance[4];
    expect(march.p5).toBe(march.p95);
    expect(march.p50).toBe(Math.round(10000 + 1000 * (16 / 31) + 3000));
    expect(forecast.income.map(({ p50 }) => p50)).toStrictEqual([5000, 5000, 5000]);
    expect(forecast.chanceBelowZero).toBe(0);
    expect(forecast.firstRiskyMonth).toBeNull();
  });

  test('uneven months make a cone, and a thin cushion shows the chance of dipping below zero', () => {
    const lumpy = Array.from({ length: 12 }, (_, i) => {
      const month = String(i + 1).padStart(2, '0');
      return t(`2026-${month === '12' ? '11' : month}-25`, i % 3 === 0 ? -3000 : 0, 'spending', 'Car');
    }).filter(({ amount }) => amount !== 0);
    const forecast = forecastCashFlow(steady('2025-06', 500, lumpy), { horizon: 6, today });
    const last = forecast.balance[forecast.balance.length - 1];
    expect(last.p5).toBeLessThan(last.p50);
    expect(last.p50).toBeLessThan(last.p95);
    expect(last.p25).toBeLessThanOrEqual(last.p50);
    expect(forecast.chanceBelowZero).toBeGreaterThan(0);
    expect(forecast.firstRiskyMonth).not.toBeNull();
  });

  test('sets one-offs aside unless they are ticked', () => {
    const car = t('2026-05-10', -20000, 'spending', 'Car dealer');
    const data = steady('2025-06', 30000, [car]);
    const without = forecastCashFlow(data, { horizon: 6, today, simulations: 500 });
    expect(without.oneOffs.map(({ id, included }) => [id, included])).toStrictEqual([[car.id, false]]);
    expect(without.months.find(({ month }) => month === '2026-05')?.net).toBe(1000);
    const withCar = forecastCashFlow(data, {
      horizon: 6,
      today,
      simulations: 500,
      includedOneOffIds: [car.id],
    });
    expect(withCar.oneOffs[0].included).toBe(true);
    expect(withCar.months.find(({ month }) => month === '2026-05')?.net).toBe(-19000);
    expect(withCar.balance.at(-1)!.p5).toBeLessThan(without.balance.at(-1)!.p5);
    // the past balance always counts it
    expect(without.history).toStrictEqual(withCar.history);
  });

  test('gives the same numbers for the same seed', () => {
    const lumpy = [t('2026-03-04', -2500, 'spending'), t('2026-08-04', 2400, 'income')];
    const a = forecastCashFlow(steady('2025-06', 500, lumpy), { horizon: 12, today, seed: 7 });
    const b = forecastCashFlow(steady('2025-06', 500, lumpy), { horizon: 12, today, seed: 7 });
    expect(a).toStrictEqual(b);
  });
});
