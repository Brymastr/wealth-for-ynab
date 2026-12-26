/**
 * Adjusted cost base (ACB) and capital gains for Canadian taxable accounts.
 *
 * Follows the CRA's average cost method: every share of one security is pooled, a buy adds its full cost
 * (price plus commission, in Canadian dollars), and a sale takes out the pool's average cost per share.
 * Amounts in another currency are converted at the exchange rate for the day of the transaction.
 *
 * Superficial loss: a loss on a sale is denied when the same security was acquired in the 30 days before
 * or after the sale and some of it is still held 30 days after. The denied part is
 *   loss x min(shares sold, shares acquired in the window, shares held at the end) / shares sold
 * and it is added to the ACB of the shares still held.
 *
 * Sources: canada.ca, "Adjusted cost base", "Superficial loss" and "Capital gains" (T4037).
 */

export type AcbTxType = 'buy' | 'sell' | 'roc' | 'split';
export type AcbCurrency = 'CAD' | 'USD';
export type AcbSource = 'manual' | 'questrade' | 'import' | 'sample';

export interface AcbTransaction {
  id: string;
  /** The security's symbol or name, as the user groups it (one pool per security). */
  security: string;
  /** Trade date, YYYY-MM-DD. */
  date: string;
  type: AcbTxType;
  /** Shares bought or sold. For a split, the number of new shares for each old share (2 for a 2-for-1). */
  shares: number;
  /** Price per share in `currency` (buy and sell), or the total return of capital in `currency` (roc). */
  price: number;
  currency: AcbCurrency;
  /** Canadian dollars for one unit of `currency`. Ignored for CAD. */
  fxRate?: number | null;
  /** Commission and fees in `currency`. */
  commission?: number;
  memo?: string;
  source?: AcbSource;
  /** Where the shares came from when they were acquired outside the broker that holds them, like E*Trade. */
  origin?: 'rsu' | 'espp' | 'transfer' | null;
}

export interface AcbRow {
  tx: AcbTransaction;
  /** Canadian dollars per unit of the transaction's currency, or null when a foreign rate is missing. */
  rate: number | null;
  /** Cost (buy) or proceeds (sell) in CAD, after commission. */
  amount: number;
  /** Capital gain or loss in CAD after any superficial loss is denied. Sales only. */
  gain: number | null;
  /** The loss before the superficial loss rule. Sales at a loss only. */
  lossBeforeDenial: number | null;
  /** The part of the loss that the superficial loss rule denies and adds to ACB. */
  deniedLoss: number;
  /** True while the 30 days after a sale at a loss haven't all passed, so the denied part can still change. */
  provisional: boolean;
  shareBalance: number;
  changeInAcb: number;
  acb: number;
  acbPerShare: number;
  /** Something the row needs before its numbers can be trusted. */
  problem: 'missing-rate' | 'oversold' | null;
}

export interface AcbHolding {
  security: string;
  shares: number;
  acb: number;
  acbPerShare: number;
  realizedGain: number;
  rows: AcbRow[];
  problems: number;
}

export interface AcbYear {
  year: number;
  proceeds: number;
  cost: number;
  gain: number;
  deniedLoss: number;
  /** Half of the net gain is taxable (inclusion rate 50%). A net loss carries over and isn't taxable. */
  taxable: number;
  sales: AcbRow[];
}

const DAY = 24 * 60 * 60 * 1000;
const round = (value: number) => Math.round(value * 100) / 100;
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);

export function addDays(date: string, days: number) {
  return new Date(time(date) + days * DAY).toISOString().slice(0, 10);
}

/** CAD per unit of the transaction's currency: 1 for CAD, the stored rate, or a looked-up daily rate. */
export function rateFor(tx: AcbTransaction, rates: FxRates = {}): number | null {
  if (tx.currency === 'CAD') return 1;
  if (tx.fxRate && tx.fxRate > 0) return tx.fxRate;
  return usdCadOn(rates, tx.date);
}

/** Bank of Canada USD/CAD rates by date. Weekends and holidays fall back to the last business day before. */
export type FxRates = Record<string, number>;

export function usdCadOn(rates: FxRates, date: string): number | null {
  for (let back = 0; back < 7; back++) {
    const rate = rates[addDays(date, -back)];
    if (rate) return rate;
  }
  return null;
}

/** Sorts by date, then buys before sales on the same day, then by the order given. */
function ordered(transactions: AcbTransaction[]) {
  const rank: Record<AcbTxType, number> = { split: 0, buy: 1, roc: 2, sell: 3 };
  return transactions
    .map((tx, index) => ({ tx, index }))
    .sort(
      (a, b) => a.tx.date.localeCompare(b.tx.date) || rank[a.tx.type] - rank[b.tx.type] || a.index - b.index,
    )
    .map(({ tx }) => tx);
}

/** The ledger of one security, row by row, as on a broker statement. */
export function ledger(transactions: AcbTransaction[], rates: FxRates = {}, today = new Date()): AcbRow[] {
  const txs = ordered(transactions);
  const todayIso = today.toISOString().slice(0, 10);

  // Shares held at the end of each day, for the superficial loss rule's "still held 30 days later".
  const balanceAfter = (date: string) => {
    let shares = 0;
    for (const tx of txs) {
      if (tx.date > date) break;
      if (tx.type === 'buy') shares += tx.shares;
      else if (tx.type === 'sell') shares -= tx.shares;
      else if (tx.type === 'split') shares *= tx.shares;
    }
    return shares;
  };
  const acquiredBetween = (from: string, to: string) =>
    txs
      .filter(tx => tx.type === 'buy' && tx.date >= from && tx.date <= to)
      .reduce((sum, tx) => sum + tx.shares, 0);

  const rows: AcbRow[] = [];
  let shares = 0;
  let acb = 0;

  for (const tx of txs) {
    const rate = rateFor(tx, rates);
    const fx = rate ?? 0;
    const commission = tx.commission ?? 0;
    let amount = 0;
    let gain: number | null = null;
    let lossBeforeDenial: number | null = null;
    let deniedLoss = 0;
    let provisional = false;
    let problem: AcbRow['problem'] = rate === null ? 'missing-rate' : null;
    const before = acb;

    if (tx.type === 'buy') {
      amount = round((tx.shares * tx.price + commission) * fx);
      shares += tx.shares;
      acb += amount;
    } else if (tx.type === 'sell') {
      amount = round((tx.shares * tx.price - commission) * fx);
      if (tx.shares > shares + 1e-9) problem = problem ?? 'oversold';
      const sold = Math.min(tx.shares, shares);
      const cost = shares > 0 ? (acb / shares) * sold : 0;
      let result = amount - cost;
      if (result < 0) {
        lossBeforeDenial = round(-result);
        const end = addDays(tx.date, 30);
        const acquired = acquiredBetween(addDays(tx.date, -30), end);
        const heldAtEnd = Math.max(0, balanceAfter(end));
        const affected = Math.min(tx.shares, acquired, heldAtEnd);
        if (affected > 0) {
          deniedLoss = round((-result * affected) / tx.shares);
          result += deniedLoss;
        }
        provisional = end > todayIso;
      }
      gain = round(result);
      shares -= sold;
      acb = acb - cost + deniedLoss;
      if (shares <= 1e-9 && deniedLoss === 0) {
        shares = 0;
        acb = 0;
      }
    } else if (tx.type === 'roc') {
      // A return of capital lowers ACB; anything past zero is a capital gain.
      amount = round(tx.price * fx);
      acb -= amount;
      if (acb < 0) {
        gain = round(-acb);
        acb = 0;
      }
    } else if (tx.type === 'split') {
      shares *= tx.shares;
    }

    acb = round(acb);
    rows.push({
      tx,
      rate,
      amount,
      gain,
      lossBeforeDenial,
      deniedLoss,
      provisional,
      shareBalance: round(shares * 10000) / 10000,
      changeInAcb: round(acb - before),
      acb,
      acbPerShare: shares > 0 ? acb / shares : 0,
      problem,
    });
  }
  return rows;
}

/** One holding per security, in the order securities first appear, with its ledger. */
export function holdings(
  transactions: AcbTransaction[],
  rates: FxRates = {},
  today = new Date(),
): AcbHolding[] {
  const bySecurity = new Map<string, AcbTransaction[]>();
  for (const tx of transactions) {
    const list = bySecurity.get(tx.security) ?? [];
    list.push(tx);
    bySecurity.set(tx.security, list);
  }
  return [...bySecurity.entries()].map(([security, txs]) => {
    const rows = ledger(txs, rates, today);
    const last = rows.at(-1);
    return {
      security,
      shares: last?.shareBalance ?? 0,
      acb: last?.acb ?? 0,
      acbPerShare: last?.acbPerShare ?? 0,
      realizedGain: round(rows.reduce((sum, row) => sum + (row.gain ?? 0), 0)),
      rows,
      problems: rows.filter(row => row.problem).length,
    };
  });
}

/** Capital gains by calendar year of the trade date, newest year first. */
export function gainsByYear(list: AcbHolding[]): AcbYear[] {
  const years = new Map<number, AcbYear>();
  for (const holding of list)
    for (const row of holding.rows) {
      if (row.gain === null) continue;
      const year = Number(row.tx.date.slice(0, 4));
      const entry = years.get(year) ?? {
        year,
        proceeds: 0,
        cost: 0,
        gain: 0,
        deniedLoss: 0,
        taxable: 0,
        sales: [],
      };
      if (row.tx.type === 'sell') {
        entry.proceeds += row.amount;
        entry.cost += row.amount - row.gain;
      }
      entry.gain += row.gain;
      entry.deniedLoss += row.deniedLoss;
      entry.sales.push(row);
      years.set(year, entry);
    }
  return [...years.values()]
    .map(entry => ({
      ...entry,
      proceeds: round(entry.proceeds),
      cost: round(entry.cost),
      gain: round(entry.gain),
      deniedLoss: round(entry.deniedLoss),
      taxable: round(Math.max(0, entry.gain) / 2),
    }))
    .sort((a, b) => b.year - a.year);
}

const CSV_HEADERS = ['Security', 'Date', 'Type', 'Shares', 'Price', 'Currency', 'Rate', 'Commission', 'Memo'];

/** A year's sales as CSV, one line per sale, for a tax preparer or Schedule 3. */
export function yearCsv(year: AcbYear) {
  const cell = (value: string | number) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [
    ['Security', 'Date', 'Shares', 'Proceeds (CAD)', 'ACB (CAD)', 'Gain (CAD)', 'Denied loss (CAD)'],
  ];
  for (const row of year.sales)
    lines.push([
      row.tx.security,
      row.tx.date,
      String(row.tx.type === 'sell' ? row.tx.shares : 0),
      row.amount.toFixed(2),
      (row.amount - (row.gain ?? 0)).toFixed(2),
      (row.gain ?? 0).toFixed(2),
      row.deniedLoss.toFixed(2),
    ]);
  return lines.map(line => line.map(cell).join(',')).join('\n');
}

/** All transactions as CSV, in the same columns `parseCsv` reads. */
export function transactionsCsv(transactions: AcbTransaction[]) {
  const cell = (value: string | number | null | undefined) => {
    const text = value === null || value === undefined ? '' : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [
    CSV_HEADERS.join(','),
    ...ordered(transactions).map(tx =>
      [tx.security, tx.date, tx.type, tx.shares, tx.price, tx.currency, tx.fxRate, tx.commission, tx.memo]
        .map(cell)
        .join(','),
    ),
  ].join('\n');
}

function splitCsvLine(line: string) {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (char === '"') quoted = false;
      else current += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      cells.push(current);
      current = '';
    } else current += char;
  }
  cells.push(current);
  return cells.map(cell => cell.trim());
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Reads 2026-11-27, 2026/11/27 or 2026-Nov-27. */
export function parseDate(text: string): string | null {
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const named = /^(\d{4})-([a-z]{3})-(\d{1,2})$/i.exec(text);
  if (named) {
    const month = MONTHS.indexOf(named[2].toLowerCase()) + 1;
    if (month > 0) return `${named[1]}-${String(month).padStart(2, '0')}-${named[3].padStart(2, '0')}`;
  }
  return null;
}

const number = (text: string | undefined) => {
  if (!text) return 0;
  const value = Number(text.replace(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1'));
  return Number.isFinite(value) ? value : NaN;
};

export interface CsvResult {
  transactions: AcbTransaction[];
  errors: string[];
}

/**
 * Reads transactions from CSV with a header row. Columns, in any order and any case:
 * Security, Date, Type (Buy, Sell, ROC, Split), Shares, Price (per share; for ROC the total),
 * Currency (CAD or USD, default CAD), Rate (CAD per unit, optional), Commission, Memo.
 */
export function parseCsv(text: string, makeId: () => string): CsvResult {
  const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
  if (lines.length === 0) return { transactions: [], errors: ['The file is empty.'] };
  const header = splitCsvLine(lines[0]).map(cell => cell.toLowerCase());
  const col = (...names: string[]) => header.findIndex(cell => names.includes(cell));
  const at = {
    security: col('security', 'symbol'),
    date: col('date', 'trade date'),
    type: col('type', 'transaction', 'action'),
    shares: col('shares', 'quantity'),
    price: col('price', 'price per share', 'amount/share'),
    currency: col('currency'),
    rate: col('rate', 'fx rate', 'exchange rate'),
    commission: col('commission', 'comm.', 'fees'),
    memo: col('memo', 'note', 'notes'),
  };
  const missing = (['security', 'date', 'type', 'shares', 'price'] as const).filter(key => at[key] < 0);
  if (missing.length > 0)
    return { transactions: [], errors: [`The header row has no ${missing.join(', ')} column.`] };

  const transactions: AcbTransaction[] = [];
  const errors: string[] = [];
  lines.slice(1).forEach((line, index) => {
    const cells = splitCsvLine(line);
    const lineNo = index + 2;
    const date = parseDate(cells[at.date] ?? '');
    const kind = (cells[at.type] ?? '').toLowerCase();
    const type: AcbTxType | null =
      kind === 'buy'
        ? 'buy'
        : kind === 'sell'
          ? 'sell'
          : kind === 'roc' || kind.includes('return of capital')
            ? 'roc'
            : kind === 'split'
              ? 'split'
              : null;
    const currency = ((at.currency >= 0 ? cells[at.currency] : '') || 'CAD').toUpperCase();
    const shares = number(cells[at.shares]);
    const price = number(cells[at.price]);
    const rate = at.rate >= 0 ? number(cells[at.rate]) : 0;
    const commission = at.commission >= 0 ? number(cells[at.commission]) : 0;
    const security = cells[at.security] ?? '';
    if (!security) return errors.push(`Line ${lineNo}: no security.`);
    if (!date) return errors.push(`Line ${lineNo}: the date "${cells[at.date] ?? ''}" isn't a date.`);
    if (!type)
      return errors.push(`Line ${lineNo}: the type "${cells[at.type] ?? ''}" isn't Buy, Sell, ROC or Split.`);
    if (currency !== 'CAD' && currency !== 'USD')
      return errors.push(`Line ${lineNo}: only CAD and USD are supported.`);
    if ([shares, price, rate, commission].some(Number.isNaN))
      return errors.push(`Line ${lineNo}: a number didn't read.`);
    transactions.push({
      id: makeId(),
      security,
      date,
      type,
      shares,
      price,
      currency,
      fxRate: rate || null,
      commission: commission || 0,
      memo: at.memo >= 0 ? cells[at.memo] || undefined : undefined,
      source: 'import',
    });
  });
  return { transactions, errors };
}
