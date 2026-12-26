/**
 * Capital gains transactions as the web app sends them (see web/src/services/acb.ts). Everything is checked
 * and rebuilt here before it is saved, so only these fields, with sensible values, reach the database.
 */
export type AcbTxType = 'buy' | 'sell' | 'roc' | 'split';

export interface AcbTransaction {
  id: string;
  security: string;
  date: string;
  type: AcbTxType;
  shares: number;
  price: number;
  currency: 'CAD' | 'USD';
  fxRate: number | null;
  commission: number;
  memo?: string;
  source: 'manual' | 'questrade' | 'import' | 'sample';
  origin: 'rsu' | 'espp' | 'transfer' | null;
}

export interface AcbData {
  transactions: AcbTransaction[];
  /** Names the user picked for broker symbols, like { RIVN: 'Rivian' }. */
  names: Record<string, string>;
}

/** Keeps one DynamoDB item well under its 400 KB limit. */
export const MAX_TRANSACTIONS = 1500;
const MAX_NUMBER = 1_000_000_000;

const bad = (message: string) => ({ code: 400, message });

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, name: string, max: number, required = true) {
  if (value === undefined || value === null || value === '') {
    if (required) throw bad(`${name} is required`);
    return undefined;
  }
  if (typeof value !== 'string' || value.length > max) throw bad(`${name} must be text up to ${max} characters`);
  return value.trim();
}

function num(value: unknown, name: string, { min = 0, optional = false } = {}) {
  if ((value === undefined || value === null) && optional) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > MAX_NUMBER) {
    throw bad(`${name} must be a number`);
  }
  return value;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], name: string, fallback?: T): T {
  if ((value === undefined || value === null) && fallback !== undefined) return fallback;
  if (!allowed.includes(value as T)) throw bad(`${name} must be one of ${allowed.join(', ')}`);
  return value as T;
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

function transaction(input: unknown, index: number): AcbTransaction {
  const at = `Transaction ${index + 1}`;
  if (!isObject(input)) throw bad(`${at} must be an object`);
  const id = text(input.id, `${at} id`, 64) as string;
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw bad(`${at} id has odd characters`);
  if (!isIsoDate(input.date)) throw bad(`${at} date must be YYYY-MM-DD`);
  const type = oneOf(input.type, ['buy', 'sell', 'roc', 'split'] as const, `${at} type`);
  const memo = text(input.memo, `${at} memo`, 200, false);
  const fxRate = num(input.fxRate, `${at} rate`, { optional: true });
  return {
    id,
    security: text(input.security, `${at} security`, 60) as string,
    date: input.date,
    type,
    shares: num(input.shares, `${at} shares`) as number,
    price: num(input.price, `${at} price`) as number,
    currency: oneOf(input.currency, ['CAD', 'USD'] as const, `${at} currency`, 'CAD'),
    fxRate: fxRate && fxRate > 0 ? fxRate : null,
    commission: (num(input.commission, `${at} commission`, { optional: true }) ?? 0) as number,
    ...(memo ? { memo } : {}),
    source: oneOf(input.source, ['manual', 'questrade', 'import', 'sample'] as const, `${at} source`, 'manual'),
    origin: input.origin === undefined || input.origin === null
      ? null
      : oneOf(input.origin, ['rsu', 'espp', 'transfer'] as const, `${at} origin`),
  };
}

export function parseAcbData(input: unknown): AcbData {
  if (!isObject(input) || !Array.isArray(input.transactions)) throw bad('Expected { transactions: [...] }');
  if (input.transactions.length > MAX_TRANSACTIONS) throw bad(`At most ${MAX_TRANSACTIONS} transactions`);
  const transactions = input.transactions.map(transaction);
  const ids = new Set(transactions.map(tx => tx.id));
  if (ids.size !== transactions.length) throw bad('Transaction ids must be unique');
  return { transactions, names: names(input.names) };
}

function names(input: unknown): Record<string, string> {
  if (input === undefined || input === null) return {};
  if (!isObject(input) || Object.keys(input).length > 200) throw bad('Names must be an object of up to 200');
  const result: Record<string, string> = {};
  for (const [symbol, name] of Object.entries(input)) {
    if (!/^[A-Za-z0-9.\-]{1,20}$/.test(symbol)) throw bad('Name keys must be symbols');
    result[symbol] = text(name, `Name for ${symbol}`, 60) as string;
  }
  return result;
}

/** Bank of Canada Valet observations to { date: rate }. */
export function valetRates(body: unknown): Record<string, number> {
  const rates: Record<string, number> = {};
  if (!isObject(body) || !Array.isArray(body.observations)) return rates;
  for (const row of body.observations) {
    if (!isObject(row) || !isIsoDate(row.d) || !isObject(row.FXUSDCAD)) continue;
    const value = Number(row.FXUSDCAD.v);
    if (Number.isFinite(value) && value > 0) rates[row.d] = value;
  }
  return rates;
}
