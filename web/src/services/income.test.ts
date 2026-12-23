import type { IncomeSource, IncomeTransaction } from '@/types';
import {
  classifyIncome,
  detectCadence,
  detectIncomeSources,
  fromDayNumber,
  memoTag,
  summarizeIncome,
  toDayNumber,
} from './income';

let nextId = 0;
function deposit(
  date: string,
  amount: number,
  memo: string | null = null,
  payeeId = 'employer',
): IncomeTransaction {
  nextId++;
  return {
    id: `${nextId}`,
    date,
    amount,
    payeeId,
    payeeName: payeeId === 'employer' ? 'Employer' : payeeId,
    accountId: 'chequing',
    accountName: 'Chequing',
    memo,
  };
}

/** Every 14 days from a start date. */
function biweekly(start: string, count: number, amount = 3000): IncomeTransaction[] {
  const first = toDayNumber(start);
  return Array.from({ length: count }, (_, i) => deposit(fromDayNumber(first + i * 14), amount));
}

describe('memoTag', () => {
  test.each([
    ['ESPP', 'espp'],
    ['espp purchase', 'espp'],
    ['RSU tax righting', 'rsu'],
    ['Bonus', 'bonus'],
    ['Q1 bonus!', 'bonus'],
    [null, null],
    ['', null],
    ['paycheque', null],
    ['bonuses', null],
  ])('%s', (memo, expected) => {
    expect(memoTag(memo)).toBe(expected);
  });

  test('the first tag wins', () => {
    expect(memoTag('RSU and ESPP')).toBe('rsu');
  });
});

describe('detectCadence', () => {
  test('biweekly', () => {
    expect(detectCadence(biweekly('2026-01-02', 10).map(({ date }) => date))).toBe('biweekly');
  });

  test('biweekly with an off-schedule deposit mixed in', () => {
    const dates = [...biweekly('2026-01-02', 10).map(({ date }) => date), '2026-02-23'];
    expect(detectCadence(dates)).toBe('biweekly');
  });

  test('weekly', () => {
    expect(detectCadence(['2026-01-02', '2026-01-09', '2026-01-16', '2026-01-23'])).toBe('weekly');
  });

  test('semi-monthly', () => {
    const dates = [
      '2026-01-15',
      '2026-01-30',
      '2026-02-13',
      '2026-02-27',
      '2026-03-13',
      '2026-03-31',
      '2026-04-15',
    ];
    expect(detectCadence(dates)).toBe('semimonthly');
  });

  test('monthly', () => {
    expect(detectCadence(['2026-01-31', '2026-02-27', '2026-03-31', '2026-04-30', '2026-05-29'])).toBe(
      'monthly',
    );
  });

  test('irregular deposits have no cadence', () => {
    expect(detectCadence(['2026-01-02', '2026-01-05', '2026-03-20', '2026-03-22', '2026-07-01'])).toBeNull();
  });

  test('too few deposits', () => {
    expect(detectCadence(['2026-01-02', '2026-01-16'])).toBeNull();
  });
});

describe('detectIncomeSources', () => {
  test('finds recurring payees and skips one-off ones, biggest first', () => {
    const transactions = [
      ...biweekly('2026-01-02', 8, 3000),
      deposit('2026-01-31', 5, null, 'bank'),
      deposit('2026-02-28', 5, null, 'bank'),
      deposit('2026-03-31', 5, null, 'bank'),
      deposit('2026-02-10', 40, null, 'store'),
      deposit('2026-06-01', 25, null, 'store'),
    ];

    const sources = detectIncomeSources(transactions);

    expect(sources.map(({ payeeId, cadence }) => [payeeId, cadence])).toStrictEqual([
      ['employer', 'biweekly'],
      ['bank', 'monthly'],
    ]);
    expect(sources[0].total).toBe(24000);
    expect(sources[0].deposits).toBe(8);
  });
});

describe('classifyIncome', () => {
  const source: IncomeSource = {
    payeeId: 'employer',
    payeeName: 'Employer',
    cadence: 'biweekly',
    deposits: 0,
    total: 0,
    firstDate: '',
    lastDate: '',
  };

  test('memo tags decide, then the payday check', () => {
    const transactions = [
      ...biweekly('2026-01-02', 5, 3000), // Jan 2 to Feb 27
      deposit('2026-03-13', 2200, 'ESPP'), // payday, lower
      deposit('2026-03-27', 4100, 'RSU tax righting'), // payday, higher
      deposit('2026-03-27', 9000, 'Bonus'), // bonus on a payday
      deposit('2026-02-23', 1200), // off schedule, untagged
      deposit('2026-04-13', 3000), // Monday after the Apr 10 payday, still counts
    ];

    const kinds = Object.fromEntries(
      classifyIncome(transactions, source).map(({ date, amount, kind }) => [`${date} ${amount}`, kind]),
    );

    expect(kinds['2026-01-02 3000']).toBe('regular');
    expect(kinds['2026-03-13 2200']).toBe('espp');
    expect(kinds['2026-03-27 4100']).toBe('rsu');
    expect(kinds['2026-03-27 9000']).toBe('bonus');
    expect(kinds['2026-02-23 1200']).toBe('extra');
    expect(kinds['2026-04-13 3000']).toBe('regular');
  });

  test('two untagged deposits on one payday: the bigger is the paycheque', () => {
    const transactions = [...biweekly('2026-01-02', 4, 3000), deposit('2026-01-16', 500)];

    const onPayday = classifyIncome(transactions, source).filter(({ date }) => date === '2026-01-16');

    expect(onPayday.map(({ amount, kind }) => [amount, kind])).toStrictEqual([
      [3000, 'regular'],
      [500, 'extra'],
    ]);
  });

  test('only counts the chosen payee', () => {
    const transactions = [...biweekly('2026-01-02', 3), deposit('2026-01-02', 10, null, 'someone-else')];
    expect(classifyIncome(transactions, source)).toHaveLength(3);
  });

  test('semi-monthly paydays near the 15th and the end of the month', () => {
    const semi: IncomeSource = { ...source, cadence: 'semimonthly' };
    const transactions = [
      deposit('2026-01-15', 2000),
      deposit('2026-01-30', 2000), // the 31st is a Saturday
      deposit('2026-02-13', 2000), // the 15th is a Sunday
      deposit('2026-02-27', 2000),
      deposit('2026-03-13', 2000),
      deposit('2026-03-31', 2000),
      deposit('2026-03-22', 700),
    ];

    const kinds = classifyIncome(transactions, semi).map(({ date, kind }) => `${date} ${kind}`);

    expect(kinds).toContain('2026-01-30 regular');
    expect(kinds).toContain('2026-02-13 regular');
    expect(kinds).toContain('2026-03-22 extra');
  });
});

describe('summarizeIncome', () => {
  const source: IncomeSource = {
    payeeId: 'employer',
    payeeName: 'Employer',
    cadence: 'biweekly',
    deposits: 0,
    total: 0,
    firstDate: '',
    lastDate: '',
  };

  test('totals by year and by kind', () => {
    const transactions = [
      ...biweekly('2025-11-07', 4, 2800), // Nov 7 to Dec 19, 2025
      ...biweekly('2026-01-02', 3, 3000),
      deposit('2026-01-30', 2000, 'ESPP'),
      deposit('2026-01-30', 10000, 'Bonus'),
      deposit('2026-02-04', 500),
    ];

    const summary = summarizeIncome(classifyIncome(transactions, source), new Date('2026-06-01T12:00:00'));

    expect(summary.years).toStrictEqual([
      { year: 2025, regular: 11200, bonus: 0, extra: 0, total: 11200, paycheques: 4, averageRegular: 2800 },
      {
        year: 2026,
        regular: 11000,
        bonus: 10000,
        extra: 500,
        total: 21500,
        paycheques: 4,
        averageRegular: 3000,
      },
    ]);
    expect(summary.allTime).toBe(32700);
    expect(summary.thisYear).toBe(21500);
    expect(summary.averageRegularThisYear).toBe(3000);
    expect(summary.firstYear?.year).toBe(2025);
    expect(summary.latest?.date).toBe('2026-01-30');
    expect(summary.latest?.kind).toBe('espp');
    expect(summary.regularPay).toHaveLength(8);
  });

  test('no deposits', () => {
    const summary = summarizeIncome([]);
    expect(summary.allTime).toBe(0);
    expect(summary.latest).toBeNull();
    expect(summary.years).toStrictEqual([]);
  });
});

describe('summarizeIncome with more than one source', () => {
  test('totals cover every source, paycheque stats only the main one', () => {
    const employer: IncomeSource = {
      payeeId: 'employer',
      payeeName: 'Employer',
      cadence: 'biweekly',
      deposits: 0,
      total: 0,
      firstDate: '',
      lastDate: '',
    };
    const bank: IncomeSource = { ...employer, payeeId: 'bank', payeeName: 'bank', cadence: 'monthly' };
    const transactions = [
      ...biweekly('2026-01-02', 3, 3000),
      deposit('2026-01-31', 10, null, 'bank'),
      deposit('2026-02-28', 10, null, 'bank'),
      deposit('2026-03-31', 10, null, 'bank'),
    ];
    const deposits = [...classifyIncome(transactions, employer), ...classifyIncome(transactions, bank)];

    const summary = summarizeIncome(deposits, new Date('2026-06-01T12:00:00'), 'employer');

    expect(summary.thisYear).toBe(9030);
    expect(summary.years[0].paycheques).toBe(3);
    expect(summary.averageRegularThisYear).toBe(3000);
    expect(summary.latest?.payeeId).toBe('employer');
    expect(summary.regularPay).toHaveLength(3);
  });
});
