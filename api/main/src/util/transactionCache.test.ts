import { TransactionDetail } from 'ynab';
import TransactionCache, { FetchTransactions } from './transactionCache';

const t = (id: string, amount = -1000, deleted = false) =>
  ({ id, amount, deleted }) as unknown as TransactionDetail;

function fakeYnab(full: TransactionDetail[], changes: TransactionDetail[] = []) {
  const calls: (number | undefined)[] = [];
  const fetch: FetchTransactions = async knowledge => {
    calls.push(knowledge);
    return knowledge === undefined
      ? { transactions: full, serverKnowledge: 10 }
      : { transactions: changes, serverKnowledge: knowledge + 1 };
  };
  return { fetch, calls };
}

describe('TransactionCache', () => {
  it('downloads everything once, then asks only for changes and applies them', async () => {
    const cache = new TransactionCache();
    const ynab = fakeYnab([t('a'), t('b'), t('gone', -1, true)], [t('a', -5000), t('b', 0, true), t('c')]);

    const first = await cache.get('user', 'plan', ynab.fetch);
    expect(first.delta).toBe(false);
    expect(first.transactions.map(x => x.id)).toEqual(['a', 'b']);

    const second = await cache.get('user', 'plan', ynab.fetch);
    expect(second.delta).toBe(true);
    expect(ynab.calls).toEqual([undefined, 10]);
    expect(second.transactions.map(x => [x.id, x.amount])).toEqual([
      ['a', -5000],
      ['c', -1000],
    ]);
  });

  it('keeps users apart', async () => {
    const cache = new TransactionCache();
    const one = fakeYnab([t('mine')]);
    const two = fakeYnab([t('theirs')]);
    await cache.get('user-1', 'plan', one.fetch);
    const other = await cache.get('user-2', 'plan', two.fetch);
    expect(other.delta).toBe(false);
    expect(other.transactions.map(x => x.id)).toEqual(['theirs']);
  });

  it('downloads everything again after 15 minutes unused', async () => {
    let clock = 0;
    const cache = new TransactionCache({ now: () => clock });
    const ynab = fakeYnab([t('a')]);
    await cache.get('user', 'plan', ynab.fetch);
    clock = 15 * 60_000 + 1;
    const again = await cache.get('user', 'plan', ynab.fetch);
    expect(again.delta).toBe(false);
    expect(ynab.calls).toEqual([undefined, undefined]);
  });

  it('drops the least recently used plans past the transaction cap, but never the one just loaded', async () => {
    const cache = new TransactionCache({ maxTransactions: 3 });
    await cache.get('u', 'p1', fakeYnab([t('1'), t('2')]).fetch);
    await cache.get('u', 'p2', fakeYnab([t('3'), t('4')]).fetch);
    expect(cache.size).toBe(1);
    const big = await cache.get('u', 'p3', fakeYnab([t('5'), t('6'), t('7'), t('8')]).fetch);
    expect(big.transactions).toHaveLength(4);
    expect(cache.size).toBe(1);
  });

  it('drops the plan and passes the error on when YNAB refuses a delta, so memory never answers for it', async () => {
    const cache = new TransactionCache();
    const calls: (number | undefined)[] = [];
    let refuse = false;
    const fetch: FetchTransactions = async knowledge => {
      calls.push(knowledge);
      if (refuse) throw { code: 401, message: 'revoked' };
      return { transactions: [t('a')], serverKnowledge: 5 };
    };
    await cache.get('user', 'plan', fetch);
    refuse = true;
    await expect(cache.get('user', 'plan', fetch)).rejects.toEqual({ code: 401, message: 'revoked' });
    expect(cache.size).toBe(0);
    refuse = false;
    const again = await cache.get('user', 'plan', fetch);
    expect(again.delta).toBe(false);
    expect(calls).toEqual([undefined, 5, undefined]);
  });

  it('forgets every plan of one user and keeps everyone else', async () => {
    const cache = new TransactionCache();
    await cache.get('user-1', 'p1', fakeYnab([t('a')]).fetch);
    await cache.get('user-1', 'p2', fakeYnab([t('b')]).fetch);
    await cache.get('user-2', 'p1', fakeYnab([t('c')]).fetch);
    cache.forgetUser('user-1');
    expect(cache.size).toBe(1);
    expect((await cache.get('user-2', 'p1', fakeYnab([]).fetch)).delta).toBe(true);
    expect((await cache.get('user-1', 'p1', fakeYnab([t('a')]).fetch)).delta).toBe(false);
  });

  it('shares one YNAB call between two requests for the same plan at once', async () => {
    const cache = new TransactionCache();
    const ynab = fakeYnab([t('a')]);
    const [one, two] = await Promise.all([
      cache.get('user', 'plan', ynab.fetch),
      cache.get('user', 'plan', ynab.fetch),
    ]);
    expect(ynab.calls).toEqual([undefined]);
    expect(one.transactions).toEqual(two.transactions);
  });

  it('returns transactions by date, then id, however they arrived', async () => {
    const cache = new TransactionCache();
    const dated = (id: string, date: string) =>
      ({ id, date, amount: 1, deleted: false }) as unknown as TransactionDetail;
    const ynab = fakeYnab(
      [dated('b', '2026-01-02'), dated('a', '2026-01-02'), dated('z', '2026-01-01')],
      [dated('m', '2026-01-01'), dated('z', '2026-01-03')],
    );
    const first = await cache.get('user', 'plan', ynab.fetch);
    expect(first.transactions.map(x => x.id)).toEqual(['z', 'a', 'b']);
    const second = await cache.get('user', 'plan', ynab.fetch);
    expect(second.transactions.map(x => x.id)).toEqual(['m', 'a', 'b', 'z']);
    expect(second.received).toBe(2);
  });
});
