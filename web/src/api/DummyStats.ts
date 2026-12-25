import type { SampleProfile } from './DummyDataApi';
import { randomNormal, seededRandom, type Random } from './random';
import type { Cpi, StatsAccount, StatsCategory, StatsData, StatsMonth, StatsSettings } from '@/statsTypes';

/**
 * Made-up stats data for the mock and dummy plans: monthly income, spending by category, money set aside in
 * tracking accounts, and account balances that follow from them. Same seed, same numbers. The CPI series is
 * made up too and labelled as such.
 */

interface SampleAccount extends Omit<StatsAccount, 'balance'> {
  start: number;
}

const round = (value: number) => Math.round(value * 100) / 100;

const account = (
  id: string,
  name: string,
  type: string,
  start: number,
  onBudget = true,
  interestRate: number | null = null,
  minimumPayment: number | null = null,
): SampleAccount => ({ id, name, type, onBudget, closed: false, start, interestRate, minimumPayment });

interface CategorySpec {
  id: string;
  name: string;
  group: string;
  monthly: number;
  /** Month-to-month wobble, as a share of `monthly`. */
  noise: number;
  /** Extra spending in some calendar months (0 is January). */
  season?: Record<number, number>;
  /** Spending rises by this share over the last three full months. */
  creep?: number;
}

const householdCategories: CategorySpec[] = [
  { id: 'cat-groceries', name: 'Groceries', group: 'Everyday', monthly: 950, noise: 0.08, creep: 0.28 },
  { id: 'cat-dining', name: 'Dining out', group: 'Everyday', monthly: 380, noise: 0.25, creep: 0.4 },
  { id: 'cat-gas', name: 'Gas and transit', group: 'Everyday', monthly: 260, noise: 0.15 },
  {
    id: 'cat-shopping',
    name: 'Shopping',
    group: 'Everyday',
    monthly: 320,
    noise: 0.45,
    season: { 10: 400, 11: 650 },
  },
  {
    id: 'cat-utilities',
    name: 'Utilities',
    group: 'Home',
    monthly: 210,
    noise: 0.1,
    season: { 0: 90, 1: 80, 11: 60 },
  },
  { id: 'cat-internet', name: 'Internet and phone', group: 'Home', monthly: 165, noise: 0.02 },
  { id: 'cat-property-tax', name: 'Property tax', group: 'Home', monthly: 0, noise: 0, season: { 6: 3900 } },
  { id: 'cat-interest', name: 'Mortgage interest', group: 'Home', monthly: 0, noise: 0 },
  { id: 'cat-insurance', name: 'Insurance', group: 'Bills', monthly: 240, noise: 0.01 },
  { id: 'cat-subscriptions', name: 'Subscriptions', group: 'Bills', monthly: 62, noise: 0.05, creep: 0.35 },
  { id: 'cat-travel', name: 'Travel', group: 'Fun', monthly: 120, noise: 0.6, season: { 6: 2400, 11: 900 } },
  { id: 'cat-fun', name: 'Entertainment', group: 'Fun', monthly: 140, noise: 0.35 },
  { id: 'cat-health', name: 'Health', group: 'Health', monthly: 90, noise: 0.5 },
];

const starterCategories: CategorySpec[] = [
  { id: 'cat-rent', name: 'Rent', group: 'Home', monthly: 1750, noise: 0 },
  { id: 'cat-groceries', name: 'Groceries', group: 'Everyday', monthly: 420, noise: 0.1, creep: 0.2 },
  { id: 'cat-dining', name: 'Dining out', group: 'Everyday', monthly: 210, noise: 0.3 },
  { id: 'cat-transit', name: 'Transit', group: 'Everyday', monthly: 110, noise: 0.05 },
  { id: 'cat-phone', name: 'Phone', group: 'Bills', monthly: 65, noise: 0.02 },
  { id: 'cat-subscriptions', name: 'Subscriptions', group: 'Bills', monthly: 38, noise: 0.05, creep: 0.5 },
  { id: 'cat-fun', name: 'Fun money', group: 'Fun', monthly: 180, noise: 0.4, season: { 11: 300 } },
  { id: 'cat-interest', name: 'Card interest', group: 'Bills', monthly: 0, noise: 0 },
];

/** YYYY-MM, `monthsAgo` months before this one. */
function monthAgo(monthsAgo: number) {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 15);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function sampleCpi(months: number, random: Random): Cpi {
  const observations = [];
  let value = 150;
  // CPI comes out a few weeks after the month ends, so the latest figure is two months back
  for (let ago = months + 1; ago >= 2; ago--) {
    value *= 1 + 0.0022 + randomNormal(random, 0, 0.002);
    observations.push({ month: monthAgo(ago), value: Math.round(value * 10) / 10 });
  }
  return {
    seriesId: 'SAMPLE',
    label: 'Sample price index, made up for mock data',
    source: 'Made-up sample data',
    sourceUrl: 'https://www.bankofcanada.ca/rates/price-indexes/cpi/',
    observations,
  };
}

export function sampleStatsSettings(profile: SampleProfile): StatsSettings {
  return {
    accountGroups: {},
    // YNAB keeps no rate for credit cards, so the sample plans come with one entered
    debts: { 'sample-visa': { rate: profile === 'starter' ? 20.99 : 19.99, minimumPayment: null } },
    extraPayment: profile === 'starter' ? 150 : 400,
  };
}

export function generateStats(seed: number, months: number, profile: SampleProfile): StatsData {
  const random = seededRandom(seed + 7);
  const household = profile === 'household';
  const specs = household ? householdCategories : starterCategories;

  const accounts: SampleAccount[] = household
    ? [
        account('sample-chequing', 'Chequing', 'checking', 4500),
        account('sample-savings', 'Emergency savings', 'savings', 12000),
        account('sample-visa', 'Visa', 'creditCard', -1200),
        account('sample-mortgage', 'Mortgage', 'mortgage', -468000, true, 4.79, 2900),
        account('sample-car-loan', 'Car loan', 'autoLoan', 0, true, 6.49, 640),
        account('sample-furniture', 'Furniture financing', 'personalLoan', -7600, true, 0, 95),
        account('sample-tfsa', 'TFSA', 'otherAsset', 21000, false),
        account('sample-rrsp', 'RRSP', 'otherAsset', 38000, false),
        account('sample-brokerage', 'Brokerage', 'otherAsset', 9000, false),
        account('sample-home', 'Home', 'otherAsset', 690000, false),
      ]
    : [
        account('sample-chequing', 'Chequing', 'checking', 900),
        account('sample-savings', 'Savings', 'savings', 1500),
        account('sample-visa', 'Visa', 'creditCard', -2600),
        account('sample-student-loan', 'Student loan', 'studentLoan', -27000, true, 6.2, 330),
        account('sample-tfsa', 'TFSA', 'otherAsset', 800, false),
      ];

  const balances = new Map(accounts.map(({ id, start }) => [id, start]));
  const add = (id: string, amount: number) => balances.set(id, (balances.get(id) ?? 0) + amount);
  const today = new Date();
  const fractionOfMonth = today.getDate() / 30;
  // the household bought a car about two years ago; in a younger plan the loan was already there
  const carLoanAt = 26;
  if (household && months - 1 < carLoanAt) balances.set('sample-car-loan', -31000);

  const rows: StatsMonth[] = [];
  for (let ago = months - 1; ago >= 0; ago--) {
    const key = monthAgo(ago);
    const calendarMonth = Number(key.slice(5)) - 1;
    const yearsIn = (months - 1 - ago) / 12;
    // this month is only partway through
    const share = ago === 0 ? fractionOfMonth : 1;

    let income = (household ? 8900 : 4150) * Math.pow(1.035, yearsIn) * (1 + randomNormal(random, 0, 0.015));
    if (household && calendarMonth === 2) income += 9500; // a March bonus
    income *= share;

    const spending: Record<string, number> = {};
    for (const spec of specs) {
      const creep = spec.creep && ago >= 1 && ago <= 3 ? 1 + spec.creep : 1;
      let amount = spec.monthly * creep * (1 + randomNormal(random, 0, spec.noise));
      amount += spec.season?.[calendarMonth] ?? 0;
      amount = Math.max(0, amount) * share;
      if (amount > 0) spending[spec.id] = round(amount);
    }

    // loans: interest is spending, the rest of the payment comes off the balance
    if (household) {
      const mortgage = -(balances.get('sample-mortgage') ?? 0);
      const interest = (mortgage * 0.0479) / 12;
      spending['cat-interest'] = round(interest * share);
      add('sample-mortgage', (2900 - interest) * share);
      add('sample-chequing', -2900 * share);
      if (ago === carLoanAt) add('sample-car-loan', -34000);
      const furniture = -(balances.get('sample-furniture') ?? 0);
      if (furniture > 0) {
        add('sample-furniture', Math.min(furniture, 95) * share);
        add('sample-chequing', -Math.min(furniture, 95) * share);
      }
      const car = -(balances.get('sample-car-loan') ?? 0);
      if (car > 0 && ago < carLoanAt) {
        const carInterest = (car * 0.0649) / 12;
        spending['cat-interest'] += round(carInterest * share);
        add('sample-car-loan', Math.min(car, 640 - carInterest) * share);
        add('sample-chequing', -Math.min(car + carInterest, 640) * share);
      }
    } else {
      const loan = -(balances.get('sample-student-loan') ?? 0);
      const interest = (loan * 0.062) / 12;
      add('sample-student-loan', (330 - interest) * share);
      add('sample-chequing', -330 * share);
      const card = -(balances.get('sample-visa') ?? 0);
      spending['cat-interest'] = round(((card * 0.2099) / 12) * share);
    }

    // card spending lands on the Visa; most of it gets paid off from chequing each month
    const spent = Object.values(spending).reduce((a, b) => a + b, 0);
    add('sample-visa', -spent * 0.35);
    add('sample-chequing', -spent * 0.65);
    const visa = balances.get('sample-visa') ?? 0;
    const carried = household ? -2400 : -3200;
    if (visa < carried) {
      add('sample-visa', carried - visa);
      add('sample-chequing', visa - carried);
    }

    add('sample-chequing', income);

    // set aside in tracking accounts
    const toTracking = household
      ? { 'sample-tfsa': 583, 'sample-rrsp': 350, 'sample-brokerage': 250 }
      : { 'sample-tfsa': 120 };
    let savedToTracking = 0;
    for (const [id, amount] of Object.entries(toTracking)) {
      add(id, amount * share);
      add('sample-chequing', -amount * share);
      savedToTracking += amount * share;
    }

    // whatever chequing holds above a buffer goes to savings
    const buffer = household ? 5000 : 1200;
    const extra = (balances.get('sample-chequing') ?? 0) - buffer;
    // (or comes back from savings when it runs short)
    const move = Math.max(extra, -(balances.get('sample-savings') ?? 0));
    add('sample-chequing', -move);
    add('sample-savings', move);

    // markets and the house
    for (const id of ['sample-tfsa', 'sample-rrsp', 'sample-brokerage']) {
      add(id, (balances.get(id) ?? 0) * randomNormal(random, 0.006, 0.03) * share);
    }
    add('sample-home', (balances.get('sample-home') ?? 0) * 0.003 * share);

    rows.push({
      month: key,
      income: round(income),
      spending,
      savedToTracking: round(savedToTracking),
      balances: Object.fromEntries([...balances].map(([id, balance]) => [id, round(balance)])),
    });
  }

  const categories: StatsCategory[] = specs.map(({ id, name, group }) => ({
    id,
    name,
    groupName: group,
    hidden: false,
  }));

  return {
    accounts: accounts.map(({ id, name, type, onBudget, closed, interestRate, minimumPayment }) => ({
      id,
      name,
      type,
      onBudget,
      closed,
      balance: round(balances.get(id) ?? 0),
      interestRate,
      minimumPayment,
    })),
    categories,
    months: rows,
    cpi: sampleCpi(months, random),
  };
}
