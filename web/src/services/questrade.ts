import type { AcbTransaction } from './acb';

/** One Questrade activity with a symbol, as the API's /ynab/questrade/activities returns it. */
export interface QuestradeActivity {
  account: string;
  tradeDate: string;
  settlementDate: string | null;
  type: string;
  action: string;
  symbol: string;
  description: string;
  quantity: number;
  price: number;
  grossAmount: number;
  commission: number;
  netAmount: number;
  currency: string;
}

export interface QuestradeAccount {
  number: string;
  type: string;
  taxable: boolean;
}

export interface QuestradeTransfer {
  account: string;
  date: string;
  symbol: string;
  shares: number;
  description: string;
}

export interface QuestradeImport {
  /** Buys and sales not already in the list. */
  added: AcbTransaction[];
  /** Buys and sales already imported before. */
  known: number;
  /** Shares moved in from another broker: they arrive with no cost, so they aren't added as buys. */
  transfersIn: QuestradeTransfer[];
  /** Other activities with a symbol that change shares (journals, corporate actions), left for a look. */
  other: QuestradeActivity[];
}

/** FNV-1a, enough to give each Questrade trade a steady id. */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * A steady id for a trade, so syncing the same dates twice adds nothing. Same-day fills of the same size and
 * price get a running number.
 */
export function tradeId(activity: QuestradeActivity, seen: Map<string, number>) {
  const key = [
    activity.account,
    activity.tradeDate,
    activity.symbol,
    activity.action,
    activity.quantity,
    activity.price,
  ].join('|');
  const count = seen.get(key) ?? 0;
  seen.set(key, count + 1);
  return `qt-${hash(key)}-${count}`;
}

const isTrade = (activity: QuestradeActivity) =>
  activity.type.toLowerCase() === 'trades' && /^(buy|sell)$/i.test(activity.action);

/**
 * Turns Questrade activities into capital gains transactions. The security is the Questrade symbol, unless
 * `names` maps it to a name already used here (so RIVN can join an existing "Rivian").
 */
export function fromQuestrade(
  activities: QuestradeActivity[],
  existing: AcbTransaction[],
  names: Record<string, string> = {},
): QuestradeImport {
  const existingIds = new Set(existing.map(tx => tx.id));
  const seen = new Map<string, number>();
  const result: QuestradeImport = { added: [], known: 0, transfersIn: [], other: [] };
  const ordered = [...activities].sort((a, b) => a.tradeDate.localeCompare(b.tradeDate));

  for (const activity of ordered) {
    if (isTrade(activity)) {
      const id = tradeId(activity, seen);
      if (existingIds.has(id)) {
        result.known++;
        continue;
      }
      const sell = /^sell$/i.test(activity.action);
      result.added.push({
        id,
        security: names[activity.symbol] ?? activity.symbol,
        date: activity.tradeDate,
        type: sell ? 'sell' : 'buy',
        shares: Math.abs(activity.quantity),
        price: Math.abs(activity.price),
        currency: activity.currency === 'USD' ? 'USD' : 'CAD',
        fxRate: null,
        commission: Math.round(Math.abs(activity.commission) * 100) / 100,
        source: 'questrade',
        origin: null,
      });
    } else if (activity.type.toLowerCase() === 'transfers' && activity.quantity > 0) {
      result.transfersIn.push({
        account: activity.account,
        date: activity.tradeDate,
        symbol: activity.symbol,
        shares: activity.quantity,
        description: activity.description,
      });
    } else if (!/dividend|interest|deposit|withdrawal|fee/i.test(activity.type)) {
      result.other.push(activity);
    }
  }
  return result;
}

/**
 * For each symbol moved in from another broker, the shares moved in and the shares the user has entered as
 * RSU, ESPP or transfer buys for that security, so a gap shows when a lot hasn't been entered yet.
 */
export function transferCheck(
  transfers: QuestradeTransfer[],
  transactions: AcbTransaction[],
  names: Record<string, string> = {},
) {
  const bySymbol = new Map<string, number>();
  for (const transfer of transfers)
    bySymbol.set(transfer.symbol, (bySymbol.get(transfer.symbol) ?? 0) + transfer.shares);
  return [...bySymbol.entries()].map(([symbol, movedIn]) => {
    const security = names[symbol] ?? symbol;
    const entered = transactions
      .filter(tx => tx.security === security && tx.type === 'buy' && tx.origin)
      .reduce((sum, tx) => sum + tx.shares, 0);
    return { symbol, security, movedIn, entered };
  });
}
