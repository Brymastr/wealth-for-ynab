import type { RegisteredAccount, RegisteredData, RegisteredTransaction, RoomSettings } from '@/types';
import { rrspLimit, tfsaLimit, tfsaRoomSince } from './limits';
import {
  classifyMovements,
  emptyRoomSettings,
  fhsaStartFromOpening,
  fhsaSummary,
  guessRoomType,
  rrspSummary,
  rrspYear,
  tfsaStartFromAge,
  tfsaSummary,
  trackedAccountIds,
} from './room';

const account = (id: string, name: string): RegisteredAccount => ({
  id,
  name,
  type: 'otherAsset',
  onBudget: false,
  closed: false,
  balance: 0,
});

const accounts = [
  account('chequing', 'Chequing'),
  account('tfsa', 'Wealthsimple TFSA'),
  account('tfsa2', 'Questrade TFSA'),
  account('rrsp', 'Group RRSP'),
  account('fhsa', 'FHSA'),
];

let n = 0;
function move(
  accountId: string,
  date: string,
  amount: number,
  transferAccountId: string | null = 'chequing',
  memo: string | null = null,
): RegisteredTransaction {
  return { id: `t${n++}`, date, amount, accountId, transferAccountId, payeeName: null, memo };
}

const data = (transactions: RegisteredTransaction[]): RegisteredData => ({
  accounts,
  accountIds: accounts.map(({ id }) => id),
  transactions,
});

const today = new Date('2026-12-15T12:00:00');

describe('limits', () => {
  test('match CRA for known years and stand in the latest for unpublished ones', () => {
    expect(tfsaLimit(2015)).toStrictEqual({ amount: 10000, published: true });
    expect(tfsaLimit(2027)).toStrictEqual({ amount: 7500, published: true });
    expect(tfsaLimit(2030)).toStrictEqual({ amount: 7500, published: false });
    expect(tfsaLimit(2008).amount).toBe(0);
    expect(rrspLimit(2026).amount).toBe(33810);
    expect(rrspLimit(2027).amount).toBe(35390);
  });

  test('TFSA room for someone eligible since 2009 who never contributed', () => {
    // CRA's cumulative room for 2009 to 2026 is $109,000
    expect(tfsaRoomSince(2009, 2026)).toBe(109000);
    expect(tfsaRoomSince(2009, 2027)).toBe(116500);
  });
});

describe('guessRoomType', () => {
  test.each([
    ['Wealthsimple TFSA', 'tfsa'],
    ['Tax-Free Savings', 'tfsa'],
    ['Spousal RRSP', 'rrsp'],
    ['Group RSP', 'rrsp'],
    ['First Home Savings', 'fhsa'],
    ['FHSA', 'fhsa'],
    ['Chequing', 'none'],
    ['Pirsp Savings', 'none'],
  ])('%s is %s', (name, type) => {
    expect(guessRoomType({ name })).toBe(type);
  });

  test("the user's pick wins over the guess", () => {
    const settings: RoomSettings = {
      ...emptyRoomSettings(),
      accountTypes: { tfsa2: 'none', chequing: 'fhsa' },
    };
    expect(trackedAccountIds(accounts, settings)).toStrictEqual(['chequing', 'tfsa', 'rrsp', 'fhsa']);
  });
});

describe('rrspYear', () => {
  test('the first 60 days count toward the year before', () => {
    expect(rrspYear('2027-01-01')).toBe(2026);
    expect(rrspYear('2027-03-01')).toBe(2026); // CRA's deadline for 2026
    expect(rrspYear('2027-03-02')).toBe(2027);
    expect(rrspYear('2024-02-29')).toBe(2023);
    expect(rrspYear('2024-03-01')).toBe(2024);
  });
});

describe('classifyMovements', () => {
  test('sorts transfers, same-type moves, growth and memo overrides', () => {
    const result = classifyMovements(
      data([
        move('tfsa', '2026-01-05', 500),
        move('tfsa', '2026-02-05', -200),
        move('tfsa', '2026-03-05', 1000, 'tfsa2'),
        move('tfsa', '2026-04-05', 42.1, null),
        move('tfsa', '2026-05-05', 300, null, 'Contribution from work'),
        move('tfsa', '2026-06-05', -100, null, 'Withdrew cash'),
        move('tfsa', '2026-07-05', -12, null, 'Fee'),
        move('chequing', '2026-01-05', -500, 'tfsa'),
        move('fhsa', '2026-08-05', 5000, 'rrsp'),
        move('rrsp', '2026-08-05', -5000, 'fhsa'),
      ]),
      emptyRoomSettings(),
    );
    expect(result.map(({ accountId, kind }) => `${accountId}:${kind}`)).toStrictEqual([
      'tfsa:contribution',
      'tfsa:withdrawal',
      'tfsa:internal',
      'tfsa:other',
      'tfsa:contribution',
      'tfsa:withdrawal',
      'tfsa:other',
      'fhsa:contribution',
      'rrsp:withdrawal',
    ]);
    expect(result[0].accountName).toBe('Wealthsimple TFSA');
  });

  test('RRSP movements count toward their deduction year', () => {
    const [jan, apr] = classifyMovements(
      data([move('rrsp', '2026-01-20', 3000), move('rrsp', '2026-04-01', 1000)]),
      emptyRoomSettings(),
    );
    expect(jan.roomYear).toBe(2025);
    expect(apr.roomYear).toBe(2026);
  });
});

describe('tfsaSummary', () => {
  test('adds each new limit and last year’s withdrawals', () => {
    const movements = classifyMovements(
      data([
        move('tfsa', '2024-12-31', 9999), // before the start year: already in CRA's figure
        move('tfsa', '2025-02-01', 6000),
        move('tfsa', '2025-09-01', -2000),
        move('tfsa', '2026-03-01', 3000),
      ]),
      emptyRoomSettings(),
    );
    const summary = tfsaSummary(movements, { year: 2025, room: 10000 }, today);

    expect(
      summary.years.map(({ year, available, contributions, withdrawals, remaining }) => ({
        year,
        available,
        contributions,
        withdrawals,
        remaining,
      })),
    ).toStrictEqual([
      { year: 2025, available: 10000, contributions: 6000, withdrawals: 2000, remaining: 4000 },
      { year: 2026, available: 13000, contributions: 3000, withdrawals: 0, remaining: 10000 },
    ]);
    expect(summary.current?.year).toBe(2026);
    expect(summary.next).toMatchObject({ year: 2027, available: 17500, added: 7500, limitPublished: true });
    expect(summary.warning).toBeNull();
  });

  test('warns when over', () => {
    const movements = classifyMovements(data([move('tfsa', '2026-05-01', 8000)]), emptyRoomSettings());
    const summary = tfsaSummary(movements, { year: 2026, room: 7000 }, today);
    expect(summary.current?.remaining).toBe(-1000);
    expect(summary.warning).toContain('$1,000 over your 2026 TFSA room');
  });

  test('starting from the year someone turned 18', () => {
    expect(tfsaStartFromAge(2005)).toStrictEqual({ year: 2009, room: 5000 });
    expect(tfsaStartFromAge(2015)).toStrictEqual({ year: 2015, room: 10000 });
    const summary = tfsaSummary([], tfsaStartFromAge(2009), today);
    expect(summary.current?.available).toBe(109000);
  });
});

describe('rrspSummary', () => {
  const start = {
    year: 2025,
    limit: 20000,
    earnedIncome: { '2025': 100000 },
    pensionAdjustment: { '2025': 1000 },
  };

  test('adds 18% of earned income less pension adjustment, and counts January and February toward the year before', () => {
    const movements = classifyMovements(
      data([
        move('rrsp', '2025-03-10', 5000),
        move('rrsp', '2026-02-10', 3000),
        move('rrsp', '2026-04-01', 4000),
      ]),
      emptyRoomSettings(),
    );
    const summary = rrspSummary(movements, start, today);

    expect(
      summary.years.map(({ year, available, added, contributions, remaining }) => ({
        year,
        available,
        added,
        contributions,
        remaining,
      })),
    ).toStrictEqual([
      { year: 2025, available: 20000, added: 20000, contributions: 8000, remaining: 12000 },
      { year: 2026, available: 29000, added: 17000, contributions: 4000, remaining: 25000 },
    ]);
    // no 2026 earned income entered, so 2027 is the carry-forward alone
    expect(summary.next).toMatchObject({ year: 2027, available: 25000, added: 0, missingIncome: true });
  });

  test('caps new room at the dollar limit', () => {
    const summary = rrspSummary([], { year: 2026, limit: 0, earnedIncome: { '2026': 500000 } }, today);
    expect(summary.next?.added).toBe(35390);
  });

  test('in January the open year is still last year', () => {
    const summary = rrspSummary([], start, new Date('2027-01-15T12:00:00'));
    expect(summary.current?.year).toBe(2026);
  });

  test('warns inside and past the $2,000 allowance', () => {
    const small = classifyMovements(data([move('rrsp', '2026-05-01', 21000)]), emptyRoomSettings());
    expect(rrspSummary(small, { year: 2026, limit: 20000 }, today).warning).toContain('no tax');
    const big = classifyMovements(data([move('rrsp', '2026-05-01', 23000)]), emptyRoomSettings());
    expect(rrspSummary(big, { year: 2026, limit: 20000 }, today).warning).toContain('1% a month');
  });
});

describe('fhsaSummary', () => {
  test('carries unused room forward, up to $8,000', () => {
    const movements = classifyMovements(
      data([
        move('fhsa', '2024-06-01', 5000),
        move('fhsa', '2025-06-01', 8000),
        move('fhsa', '2026-06-01', 11000),
        move('fhsa', '2026-07-01', -500, null, 'Withdrawal for closing'),
      ]),
      emptyRoomSettings(),
    );
    const summary = fhsaSummary(movements, fhsaStartFromOpening(2024), today);
    expect(summary.years.map(({ year, available, remaining }) => [year, available, remaining])).toStrictEqual(
      [
        [2024, 8000, 3000],
        [2025, 11000, 3000],
        [2026, 11000, 0],
      ],
    );
    expect(summary.lifetimeLeft).toBe(16000);
    expect(summary.next?.available).toBe(8000);
  });

  test('never more than the lifetime limit', () => {
    const movements = classifyMovements(data([move('fhsa', '2026-06-01', 8000)]), emptyRoomSettings());
    const summary = fhsaSummary(movements, { year: 2026, room: 8000, contributedBefore: 30000 }, today);
    expect(summary.lifetimeLeft).toBe(2000);
    expect(summary.next?.available).toBe(2000);
  });

  test('an excess comes off next year and gets a warning', () => {
    const movements = classifyMovements(data([move('fhsa', '2026-06-01', 9000)]), emptyRoomSettings());
    const summary = fhsaSummary(movements, { year: 2026, room: 8000, contributedBefore: 0 }, today);
    expect(summary.warning).toContain('$1,000 over your 2026 FHSA room');
    expect(summary.next?.available).toBe(7000);
  });
});
