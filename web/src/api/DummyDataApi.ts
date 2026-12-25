import type {
  IncomeTransaction,
  RegisteredAccount,
  RegisteredData,
  RegisteredTransaction,
  RoomSettings,
  WorthDate,
} from '@/types';
import { newSeed, randomInt, randomNormal, seededRandom, type Random } from './random';

/** The kind of household a sample plan belongs to. */
export type SampleProfile = 'household' | 'starter';

export interface NetWorthOptions {
  /** The same seed always gives the same numbers. Leave it out for new numbers each time. */
  seed?: number;
  /** How many months, ending this month. Leave it out for a random length. */
  months?: number;
  profile?: SampleProfile;
}

interface ProfileSettings {
  startWorth: [number, number];
  monthlySavings: [number, number];
  investedShare: number;
  bigExpenses: number;
}

const profiles: Record<SampleProfile, ProfileSettings> = {
  // A couple with savings and investments, a car bought and a renovation along the way.
  household: {
    startWorth: [25000, 45000],
    monthlySavings: [1200, 1700],
    investedShare: 0.65,
    bigExpenses: 2,
  },
  // Someone starting out with a student loan, saving less, so net worth climbs from below zero.
  starter: { startWorth: [-30000, -18000], monthlySavings: [550, 850], investedShare: 0.3, bigExpenses: 1 },
};

/** The last day of the month, `monthsAgo` months before this one, as YYYY-MM-DD. */
function endOfMonth(monthsAgo: number) {
  const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo + 1, 0));
  return date.toISOString().substring(0, 10);
}

const roundCents = (value: number) => Math.round(value * 100) / 100;

export class DummyDataApi {
  /**
   * Made-up monthly net worth: steady saving that grows a little each year, investments that follow a bumpy
   * market, and a few big one-off expenses. Same seed, same numbers.
   */
  public generateNetWorth(options: NetWorthOptions = {}): WorthDate[] {
    const random = seededRandom(options.seed ?? newSeed());
    const settings = profiles[options.profile ?? 'household'];
    const months = options.months ?? randomInt(random, 8, 50);

    let invested = 0;
    let cash = randomInt(random, ...settings.startWorth);
    const startSavings = randomInt(random, ...settings.monthlySavings);

    const expenseMonths = new Map<number, number>();
    for (let i = 0; i < settings.bigExpenses; i++) {
      expenseMonths.set(randomInt(random, 3, Math.max(months - 2, 3)), randomInt(random, 4000, 12000));
    }

    const result: WorthDate[] = [];
    for (let i = 0; i < months; i++) {
      const savings = startSavings * Math.pow(1.03, Math.floor(i / 12)) + randomNormal(random, 0, 250);
      const marketReturn = randomNormal(random, 0.006, 0.035);

      invested = invested * (1 + marketReturn) + savings * settings.investedShare;
      cash += savings * (1 - settings.investedShare) - (expenseMonths.get(i) ?? 0);

      const entry: WorthDate = { date: endOfMonth(months - 1 - i), worth: roundCents(cash + invested) };
      const previous = result[i - 1];
      if (previous !== undefined) entry.previous = { date: previous.date, worth: previous.worth };
      result.push(entry);
    }

    return result;
  }

  /**
   * Made-up income: a biweekly paycheque that grows each year, with lower ESPP cheques in May and November,
   * a yearly bonus in March, the odd off-schedule deposit, and a small monthly interest payment.
   * Same seed, same deposits.
   */
  public generateIncome(seed = newSeed()): IncomeTransaction[] {
    const random: Random = seededRandom(seed);
    const DAY = 24 * 60 * 60 * 1000;
    const today = Date.now();
    const start = Date.UTC(new Date().getUTCFullYear() - 3, 0, 7);
    const income: IncomeTransaction[] = [];
    let id = 0;

    const add = (
      time: number,
      amount: number,
      payeeId: string,
      payeeName: string,
      memo: string | null = null,
    ) => {
      income.push({
        id: `dummy-income-${id++}`,
        date: new Date(time).toISOString().substring(0, 10),
        amount: roundCents(amount),
        payeeId,
        payeeName,
        accountId: 'dummy-chequing',
        accountName: 'Chequing',
        memo,
      });
    };

    const base = randomInt(random, 2400, 3600);
    let lastBonusYear = -1;
    for (let time = start; time <= today; time += 14 * DAY) {
      const date = new Date(time);
      const yearsIn = date.getUTCFullYear() - new Date(start).getUTCFullYear();
      const paycheque = base * Math.pow(1.04, yearsIn);
      const month = date.getUTCMonth();
      const isEsppCheque = (month === 4 || month === 10) && date.getUTCDate() > 14 && random() < 0.6;

      if (isEsppCheque) add(time, paycheque * 0.7, 'dummy-employer', 'Employer Inc.', 'ESPP');
      else add(time, paycheque, 'dummy-employer', 'Employer Inc.');

      if (month === 2 && lastBonusYear !== date.getUTCFullYear()) {
        lastBonusYear = date.getUTCFullYear();
        add(time, paycheque * 2.5, 'dummy-employer', 'Employer Inc.', 'Bonus');
      }

      if (random() < 0.04)
        add(time + 4 * DAY, randomInt(random, 200, 1500), 'dummy-employer', 'Employer Inc.');
    }

    const startDate = new Date(start);
    for (let month = 0; ; month++) {
      const lastDay = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + month + 1, 0);
      if (lastDay > today) break;
      add(lastDay, randomInt(random, 3, 30), 'dummy-bank', 'Savings interest');
    }

    return income.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }

  /**
   * Made-up registered accounts. The household has a TFSA with monthly transfers and one withdrawal, a group
   * RRSP paid from payroll (the YNAB memo says contribution), an RRSP topped up before each March deadline,
   * and an FHSA opened two years ago. The starter plan has a TFSA alone. Market gains come in as plain inflows,
   * which don't count. Same seed, same transactions.
   */
  public generateRegistered(seed: number, profile: SampleProfile = 'household'): RegisteredData {
    const random: Random = seededRandom(seed + 1);
    const now = new Date();
    const thisYear = now.getUTCFullYear();
    const today = now.toISOString().substring(0, 10);
    const day = (year: number, month: number, date: number) =>
      new Date(Date.UTC(year, month, date)).toISOString().substring(0, 10);

    const account = (id: string, name: string, type: string, onBudget: boolean): RegisteredAccount => ({
      id,
      name,
      type,
      onBudget,
      closed: false,
      balance: 0,
    });

    const accounts =
      profile === 'starter'
        ? [
            account('dummy-chequing', 'Chequing', 'checking', true),
            account('dummy-tfsa', 'TFSA', 'otherAsset', false),
          ]
        : [
            account('dummy-chequing', 'Chequing', 'checking', true),
            account('dummy-savings', 'Savings', 'savings', true),
            account('dummy-tfsa', 'Wealthsimple TFSA', 'otherAsset', false),
            account('dummy-group-rrsp', 'Group RRSP', 'otherAsset', false),
            account('dummy-rrsp', 'Questrade RRSP', 'otherAsset', false),
            account('dummy-fhsa', 'Wealthsimple FHSA', 'otherAsset', false),
            account('dummy-visa', 'Visa', 'creditCard', true),
          ];

    const transactions: RegisteredTransaction[] = [];
    let id = 0;
    const add = (
      accountId: string,
      date: string,
      amount: number,
      transferAccountId: string | null,
      payeeName: string | null,
      memo: string | null = null,
    ) => {
      if (date > today) return;
      transactions.push({
        id: `dummy-room-${id++}`,
        date,
        amount: roundCents(amount),
        accountId,
        transferAccountId,
        payeeName,
        memo,
      });
    };
    const fromChequing = (accountId: string, date: string, amount: number, memo: string | null = null) =>
      add(accountId, date, amount, 'dummy-chequing', 'Transfer : Chequing', memo);

    const tfsaMonthly = profile === 'starter' ? 200 : randomInt(random, 4, 6) * 100;
    const tfsaFrom = profile === 'starter' ? thisYear - 1 : thisYear - 2;
    for (let year = tfsaFrom; year <= thisYear; year++) {
      for (let month = 0; month < 12; month++) {
        fromChequing('dummy-tfsa', day(year, month, 3), tfsaMonthly);
        add(
          'dummy-tfsa',
          day(year, month + 1, 0),
          randomNormal(random, tfsaMonthly * 0.06, tfsaMonthly * 0.2),
          null,
          'Market gains',
        );
      }
    }

    if (profile === 'household') {
      // a TFSA withdrawal last summer, for a car repair: the room comes back on January 1
      add(
        'dummy-tfsa',
        day(thisYear - 1, 7, 14),
        -3000,
        'dummy-chequing',
        'Transfer : Chequing',
        'Car repair',
      );

      // group RRSP from payroll, recorded as an inflow from the employer
      for (let year = thisYear - 1; year <= thisYear; year++) {
        for (let month = 0; month < 12; month++) {
          add(
            'dummy-group-rrsp',
            day(year, month, 15),
            350,
            null,
            'Employer Inc.',
            'Group RRSP contribution',
          );
        }
      }

      // an RRSP top-up before each March deadline, which counts toward the year before
      fromChequing('dummy-rrsp', day(thisYear - 1, 1, 20), randomInt(random, 30, 45) * 100, 'RRSP deadline');
      fromChequing('dummy-rrsp', day(thisYear, 1, 18), randomInt(random, 40, 55) * 100, 'RRSP deadline');
      add('dummy-rrsp', day(thisYear, 5, 30), 820, null, 'Market gains');

      // an FHSA opened two years ago
      const fhsaYear = Math.max(thisYear - 2, 2023);
      fromChequing('dummy-fhsa', day(fhsaYear, 3, 10), 4000);
      fromChequing('dummy-fhsa', day(fhsaYear, 9, 10), 2000);
      fromChequing('dummy-fhsa', day(fhsaYear + 1, 2, 10), 8000);
      fromChequing('dummy-fhsa', day(thisYear, 0, 12), 6000);
      // moving money between the two RRSPs doesn't touch room
      add('dummy-rrsp', day(thisYear, 8, 2), 1500, 'dummy-group-rrsp', 'Transfer : Group RRSP');
      add('dummy-group-rrsp', day(thisYear, 8, 2), -1500, 'dummy-rrsp', 'Transfer : Questrade RRSP');
    }

    const balances = new Map<string, number>();
    for (const t of transactions) balances.set(t.accountId, (balances.get(t.accountId) ?? 0) + t.amount);
    for (const a of accounts) a.balance = roundCents(balances.get(a.id) ?? 0);

    return {
      accounts,
      accountIds: accounts.map(({ id }) => id),
      transactions: transactions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
    };
  }

  /** Starting figures for the sample household, as if copied from CRA. The starter plan starts with none. */
  public sampleRoomSettings(profile: SampleProfile = 'household'): RoomSettings {
    if (profile === 'starter') return { accountTypes: {}, tfsa: null, rrsp: null, fhsa: null };
    const thisYear = new Date().getUTCFullYear();
    const fhsaYear = Math.max(thisYear - 2, 2023);
    return {
      accountTypes: {},
      tfsa: { year: thisYear - 2, room: 24500 },
      rrsp: { year: thisYear - 1, limit: 21400, earnedIncome: { [String(thisYear - 1)]: 104000 } },
      fhsa: { year: fhsaYear, room: 8000, contributedBefore: 0 },
    };
  }
}

export const useDummyDataApi = () => new DummyDataApi();
