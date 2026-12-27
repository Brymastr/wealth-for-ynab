import { Account, CategoryGroupWithCategories, SubTransaction, TransactionDetail } from 'ynab';
import TransactionCache, { byDateThenId } from './transactionCache';
import { createPeriodicNetWorth } from './helpers';
import { toIncomeTransactions } from './income';
import { toStatsAccounts, toStatsMonths } from './stats';
import { historyStart, toCashFlow } from './cashFlow';
import { toRegisteredTransactions } from './registered';

// The data routes used to download the whole history from YNAB on every request. They now read it from the
// delta cache. This drives a simulated YNAB plan through hundreds of random edits (new, changed, re-dated and
// deleted transactions, splits gaining and losing parts, transfers) and checks after each one that every route's
// answer from the cache is the one a fresh full download gives.

/** A tiny seeded random generator, so a failure can be replayed. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const accountList = [
  { id: 'chequing', name: 'Chequing', type: 'checking', on_budget: true, closed: false, balance: 1_000_000 },
  { id: 'visa', name: 'Visa', type: 'creditCard', on_budget: true, closed: false, balance: -200_000 },
  { id: 'tfsa', name: 'TFSA', type: 'otherAsset', on_budget: false, closed: false, balance: 5_000_000 },
  { id: 'rrsp', name: 'RRSP', type: 'otherAsset', on_budget: false, closed: false, balance: 3_000_000 },
] as unknown as Account[];
const accountIds = accountList.map(a => a.id);
const statsAccounts = toStatsAccounts(accountList);

const groups = [
  {
    id: 'internal',
    name: 'Internal Master Category',
    hidden: false,
    deleted: false,
    categories: [{ id: 'rta', name: 'Inflow: Ready to Assign', hidden: false, deleted: false }],
  },
  {
    id: 'bills',
    name: 'Bills',
    hidden: false,
    deleted: false,
    categories: [
      { id: 'rent', name: 'Rent', hidden: false, deleted: false },
      { id: 'food', name: 'Food', hidden: false, deleted: false },
    ],
  },
] as unknown as CategoryGroupWithCategories[];
const categories = ['rta', 'rent', 'food', null];
const payees = ['Employer', 'Landlord', 'Grocer', 'Starting Balance', null];

/** One plan as YNAB holds it: every transaction ever, deleted ones kept, with the knowledge when each last changed. */
class FakePlan {
  private readonly rows = new Map<
    string,
    { transaction: TransactionDetail; changedAt: number; order: number }
  >();
  private knowledge = 100;
  private nextId = 0;
  readonly requests: string[] = [];

  constructor(private readonly rand: () => number) {}

  private pick<T>(list: T[]): T {
    return list[Math.floor(this.rand() * list.length)];
  }

  private date() {
    const year = 2019 + Math.floor(this.rand() * 8);
    const month = 1 + Math.floor(this.rand() * 12);
    const day = 1 + Math.floor(this.rand() * 28);
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  private amount() {
    return Math.round((this.rand() - 0.45) * 400_000) * 10;
  }

  private sub(parentId: string, n: number): SubTransaction {
    const transfer = this.rand() < 0.2 ? this.pick(accountIds) : null;
    return {
      id: `${parentId}-s${n}`,
      transaction_id: parentId,
      amount: this.amount(),
      category_id: transfer ? null : this.pick(categories),
      transfer_account_id: transfer,
      payee_name: this.pick(payees),
      deleted: false,
    } as unknown as SubTransaction;
  }

  private build(id: string): TransactionDetail {
    const accountId = this.pick(accountIds);
    const transfer = this.rand() < 0.15 ? this.pick(accountIds.filter(a => a !== accountId)) : null;
    const split = this.rand() < 0.15;
    return {
      id,
      date: this.date(),
      amount: this.amount(),
      account_id: accountId,
      account_name: accountList.find(a => a.id === accountId)!.name,
      payee_id: null,
      payee_name: this.pick(payees),
      category_id: split || transfer ? null : this.pick(categories),
      transfer_account_id: transfer,
      memo: this.rand() < 0.3 ? 'memo' : null,
      deleted: false,
      subtransactions: split ? [this.sub(id, 0), this.sub(id, 1), this.sub(id, 2)] : [],
    } as unknown as TransactionDetail;
  }

  private save(transaction: TransactionDetail) {
    this.knowledge += 1;
    const order = this.rows.get(transaction.id)?.order ?? this.rand();
    this.rows.set(transaction.id, { transaction, changedAt: this.knowledge, order });
  }

  /** One random change, the kind a person makes in YNAB. */
  change() {
    const live = [...this.rows.values()].filter(r => !r.transaction.deleted).map(r => r.transaction);
    const roll = this.rand();
    if (live.length === 0 || roll < 0.4) return this.save(this.build(`t${this.nextId++}`));
    const target = this.pick(live);
    if (roll < 0.55) return this.save({ ...target, amount: this.amount() });
    if (roll < 0.65) return this.save({ ...target, date: this.date() });
    if (roll < 0.72) return this.save({ ...target, account_id: this.pick(accountIds) });
    if (roll < 0.8 && target.subtransactions.length) {
      const [first, ...rest] = target.subtransactions;
      return this.save({ ...target, subtransactions: [{ ...first, deleted: true }, ...rest] });
    }
    if (roll < 0.85) return this.save({ ...target, payee_name: this.pick(payees) });
    return this.save({ ...target, deleted: true });
  }

  /**
   * What YNAB answers: a full download has no deleted transactions; a delta has everything changed since, deleted
   * ones included. Ties on the same day come in no particular order, to show nothing leans on it.
   */
  fetch = async (serverKnowledge?: number) => {
    this.requests.push(serverKnowledge === undefined ? 'full' : 'delta');
    const rows = [...this.rows.values()]
      .filter(r => (serverKnowledge === undefined ? !r.transaction.deleted : r.changedAt > serverKnowledge))
      .sort((a, b) =>
        a.transaction.date === b.transaction.date
          ? a.order - b.order
          : a.transaction.date < b.transaction.date
            ? -1
            : 1,
      );
    return { transactions: rows.map(r => r.transaction), serverKnowledge: this.knowledge };
  };

  /** The old way: the whole history, fresh. */
  full(sinceDate?: string): TransactionDetail[] {
    return [...this.rows.values()]
      .filter(r => !r.transaction.deleted && (!sinceDate || r.transaction.date >= sinceDate))
      .map(r => r.transaction);
  }
}

/** Every route's answer, from a given list of the plan's transactions. */
function answers(transactions: TransactionDetail[], registeredAccounts: string[], cashFlowSince: string) {
  const chosen = new Set(registeredAccounts);
  return {
    netWorthMonth: createPeriodicNetWorth(transactions, 'month', true),
    netWorthYear: createPeriodicNetWorth(transactions, 'year', false),
    income: toIncomeTransactions(transactions, accountList),
    stats: toStatsMonths(transactions, statsAccounts, groups, new Date('2026-12-27T12:00:00Z')),
    cashFlow: toCashFlow(
      transactions.filter(t => t.date >= cashFlowSince),
      accountList,
      cashFlowSince,
    ),
    registered: toRegisteredTransactions(transactions.filter(t => chosen.has(t.account_id))),
  };
}

/** Orders every list in an answer by id, for comparing answers whose same-day entries may come in another order. */
function unordered(value: unknown): unknown {
  if (Array.isArray(value)) {
    const keyed = value.map(item => {
      const sorted = unordered(item);
      return { sorted, key: JSON.stringify(sorted) };
    });
    return keyed.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)).map(k => k.sorted);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, unordered(v)]));
  }
  return value;
}

describe.each([1, 7, 42, 2026])('cached answers match a full download (seed %i)', seed => {
  it('after each of 150 rounds of random edits', async () => {
    const rand = random(seed);
    const plan = new FakePlan(rand);
    for (let i = 0; i < 40; i++) plan.change();

    const cache = new TransactionCache();
    const since = historyStart(new Date('2026-12-27T12:00:00Z'));
    const registered = ['tfsa', 'rrsp'];

    for (let round = 0; round < 150; round++) {
      const edits = Math.floor(rand() * 3);
      for (let i = 0; i < edits; i++) plan.change();

      const { transactions } = await cache.get('user', 'plan', plan.fetch);
      const fresh = plan.full();

      // Same transactions, field for field.
      expect(transactions).toEqual([...fresh].sort(byDateThenId));

      // Same answers as from the full download in the same order...
      const fromCache = answers(transactions, registered, since);
      expect(fromCache).toEqual(answers([...fresh].sort(byDateThenId), registered, since));
      // ...and, apart from the order of entries on the same day, the same as from YNAB's own order, which is what
      // each route used to get (the old cash flow and room routes asked YNAB for less, so ask the same way here).
      const old = answers(fresh, registered, since);
      old.cashFlow = toCashFlow(plan.full(since), accountList, since);
      old.registered = toRegisteredTransactions(
        registered.flatMap(id => fresh.filter(t => t.account_id === id)),
      );
      expect(unordered(fromCache)).toEqual(unordered(old));
    }

    // One full download, then only deltas.
    expect(plan.requests[0]).toBe('full');
    expect(plan.requests.slice(1).every(r => r === 'delta')).toBe(true);
  });
});
