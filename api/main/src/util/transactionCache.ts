import { TransactionDetail } from 'ynab';

/**
 * Keeps each plan's transactions in this Lambda's memory between requests, so a later request asks YNAB only for
 * what changed since the last download (its `last_knowledge_of_server` delta) instead of the whole history again.
 * Nothing is written anywhere: the cache goes when the Lambda instance does, and a cold start downloads everything.
 *
 * Entries are keyed by user and plan, so one user's transactions never answer another's request. An entry unused
 * for `ttlMs` is dropped, and the least recently used entries go first when the cache holds more than
 * `maxTransactions` transactions in all, to keep memory in check.
 */

export type FetchTransactions = (
  serverKnowledge?: number,
) => Promise<{ transactions: TransactionDetail[]; serverKnowledge: number }>;

interface Entry {
  transactions: Map<string, TransactionDetail>;
  serverKnowledge: number;
  usedAt: number;
}

export interface CacheOptions {
  ttlMs?: number;
  maxTransactions?: number;
  now?: () => number;
}

export default class TransactionCache {
  private readonly entries = new Map<string, Entry>();
  private readonly ttlMs: number;
  private readonly maxTransactions: number;
  private readonly now: () => number;

  constructor({ ttlMs = 15 * 60_000, maxTransactions = 100_000, now = Date.now }: CacheOptions = {}) {
    this.ttlMs = ttlMs;
    this.maxTransactions = maxTransactions;
    this.now = now;
  }

  /** The plan's live transactions, from memory topped up with YNAB's changes, or a full download on a miss. */
  public async get(
    userId: string,
    budgetId: string,
    fetch: FetchTransactions,
  ): Promise<{ transactions: TransactionDetail[]; delta: boolean }> {
    const key = `${userId}\u0000${budgetId}`;
    const now = this.now();
    this.dropExpired(now);

    let entry = this.entries.get(key);
    const delta = entry !== undefined;
    if (entry) {
      const changes = await fetch(entry.serverKnowledge);
      for (const transaction of changes.transactions) {
        if (transaction.deleted) entry.transactions.delete(transaction.id);
        else entry.transactions.set(transaction.id, transaction);
      }
      entry.serverKnowledge = changes.serverKnowledge;
    } else {
      const full = await fetch();
      entry = {
        transactions: new Map(full.transactions.filter(t => !t.deleted).map(t => [t.id, t])),
        serverKnowledge: full.serverKnowledge,
        usedAt: now,
      };
    }
    entry.usedAt = now;
    // Re-insert so the Map's order runs from least to most recently used.
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.trim();

    return { transactions: [...entry.transactions.values()], delta };
  }

  public get size() {
    return this.entries.size;
  }

  private dropExpired(now: number) {
    for (const [key, entry] of this.entries) if (now - entry.usedAt > this.ttlMs) this.entries.delete(key);
  }

  private trim() {
    let total = 0;
    for (const entry of this.entries.values()) total += entry.transactions.size;
    for (const [key, entry] of this.entries) {
      if (total <= this.maxTransactions || this.entries.size === 1) break;
      total -= entry.transactions.size;
      this.entries.delete(key);
    }
  }
}
