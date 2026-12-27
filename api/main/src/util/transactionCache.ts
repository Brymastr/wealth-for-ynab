import { createHash } from 'crypto';
import { TransactionDetail } from 'ynab';

/**
 * Keeps each plan's transactions in this Lambda's memory between requests, so a later request asks YNAB only for
 * what changed since the last download (its `last_knowledge_of_server` delta) instead of the whole history again.
 * Nothing is written anywhere: the cache goes when the Lambda instance does, and a cold start downloads everything.
 *
 * Every request still asks YNAB, with the user's own token, before anything is returned: the cache only makes that
 * request small. If it fails (the token was revoked, the plan was removed), the entry is dropped and the error goes
 * to the caller, so a user who has lost access to a plan never gets its transactions from memory.
 *
 * Entries are keyed by a one-way hash of the user and the plan, so one user's transactions never answer another's
 * request. An entry unused for `ttlMs` is dropped, and the least recently used entries go first when the cache holds
 * more than `maxTransactions` transactions in all, to keep memory in check.
 *
 * Transactions come back in date order, ties broken by id, whether they came from a full download or a delta, so
 * the same YNAB data always gives the same answer.
 */

export type FetchTransactions = (
  serverKnowledge?: number,
) => Promise<{ transactions: TransactionDetail[]; serverKnowledge: number }>;

interface Entry {
  owner: string;
  transactions: Map<string, TransactionDetail>;
  serverKnowledge: number;
  usedAt: number;
}

export interface CacheOptions {
  ttlMs?: number;
  maxTransactions?: number;
  now?: () => number;
}

export interface CacheResult {
  transactions: TransactionDetail[];
  /** Whether YNAB was asked only for changes. */
  delta: boolean;
  /** How many transactions YNAB sent back this time. */
  received: number;
}

const hash = (...parts: string[]) => createHash('sha256').update(parts.join('\u0000')).digest('hex');

export function byDateThenId(a: TransactionDetail, b: TransactionDetail) {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export default class TransactionCache {
  private readonly entries = new Map<string, Entry>();
  private readonly inFlight = new Map<string, Promise<CacheResult>>();
  private readonly ttlMs: number;
  private readonly maxTransactions: number;
  private readonly now: () => number;

  constructor({ ttlMs = 15 * 60_000, maxTransactions = 100_000, now = Date.now }: CacheOptions = {}) {
    this.ttlMs = ttlMs;
    this.maxTransactions = maxTransactions;
    this.now = now;
  }

  /** The plan's live transactions, from memory topped up with YNAB's changes, or a full download on a miss. */
  public get(userId: string, budgetId: string, fetch: FetchTransactions): Promise<CacheResult> {
    const key = hash(userId, budgetId);
    // Two requests for the same plan at once share one call to YNAB rather than both applying the same delta.
    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const request = this.load(key, hash(userId), fetch).finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, request);
    return request;
  }

  /** Drops every plan cached for this user, as when they delete their data. */
  public forgetUser(userId: string) {
    const owner = hash(userId);
    for (const [key, entry] of this.entries) if (entry.owner === owner) this.entries.delete(key);
  }

  public get size() {
    return this.entries.size;
  }

  private async load(key: string, owner: string, fetch: FetchTransactions): Promise<CacheResult> {
    const now = this.now();
    this.dropExpired(now);

    let entry = this.entries.get(key);
    const delta = entry !== undefined;
    let received: number;
    try {
      if (entry) {
        const changes = await fetch(entry.serverKnowledge);
        received = changes.transactions.length;
        for (const transaction of changes.transactions) {
          if (transaction.deleted) entry.transactions.delete(transaction.id);
          else entry.transactions.set(transaction.id, transaction);
        }
        entry.serverKnowledge = changes.serverKnowledge;
      } else {
        const full = await fetch();
        received = full.transactions.length;
        entry = {
          owner,
          transactions: new Map(full.transactions.filter(t => !t.deleted).map(t => [t.id, t])),
          serverKnowledge: full.serverKnowledge,
          usedAt: now,
        };
      }
    } catch (error) {
      this.entries.delete(key);
      throw error;
    }
    entry.usedAt = now;
    // Re-insert so the Map's order runs from least to most recently used.
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.trim();

    return { transactions: [...entry.transactions.values()].sort(byDateThenId), delta, received };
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
