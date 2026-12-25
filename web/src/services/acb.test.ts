import { describe, expect, it } from 'vitest';
import {
  gainsByYear,
  holdings,
  ledger,
  parseCsv,
  parseDate,
  transactionsCsv,
  usdCadOn,
  type AcbTransaction,
} from './acb';

let n = 0;
const tx = (
  partial: Partial<AcbTransaction> & Pick<AcbTransaction, 'date' | 'type' | 'shares' | 'price'>,
): AcbTransaction => ({
  id: `t${n++}`,
  security: 'XYZ',
  currency: 'CAD',
  ...partial,
});
const today = new Date('2030-01-01T00:00:00Z');

describe('ledger', () => {
  it('averages cost and includes commissions (CRA example style)', () => {
    const rows = ledger(
      [
        tx({ date: '2024-01-10', type: 'buy', shares: 100, price: 10, commission: 10 }),
        tx({ date: '2024-03-10', type: 'buy', shares: 100, price: 20, commission: 10 }),
        tx({ date: '2024-06-10', type: 'sell', shares: 50, price: 25, commission: 10 }),
      ],
      {},
      today,
    );
    expect(rows[1].acb).toBe(3020);
    expect(rows[1].acbPerShare).toBeCloseTo(15.1);
    // proceeds 1250 - 10 = 1240, cost 50 x 15.10 = 755
    expect(rows[2].gain).toBe(485);
    expect(rows[2].acb).toBe(2265);
    expect(rows[2].shareBalance).toBe(150);
  });

  it('converts USD at the rate given, or the daily rate', () => {
    const rates = { '2024-01-09': 1.34 };
    const rows = ledger(
      [
        tx({ date: '2024-01-10', type: 'buy', shares: 10, price: 100, currency: 'USD' }),
        tx({ date: '2024-02-10', type: 'sell', shares: 10, price: 110, currency: 'USD', fxRate: 1.35 }),
      ],
      rates,
      today,
    );
    expect(rows[0].rate).toBe(1.34); // falls back to the last business day
    expect(rows[0].amount).toBe(1340);
    expect(rows[1].gain).toBe(145);
  });

  it('flags a foreign trade with no rate', () => {
    const rows = ledger(
      [tx({ date: '2024-01-10', type: 'buy', shares: 1, price: 1, currency: 'USD' })],
      {},
      today,
    );
    expect(rows[0].problem).toBe('missing-rate');
  });

  it('denies the whole loss when as many shares were bought in the window and are still held', () => {
    const rows = ledger(
      [
        tx({ date: '2024-01-01', type: 'buy', shares: 100, price: 20 }),
        tx({ date: '2024-05-10', type: 'buy', shares: 100, price: 10 }),
        tx({ date: '2024-05-20', type: 'sell', shares: 100, price: 12 }),
      ],
      {},
      today,
    );
    // ACB/share 15, loss 300, 100 bought in window, 100 held after 30 days -> all denied
    const sale = rows[2];
    expect(sale.lossBeforeDenial).toBe(300);
    expect(sale.deniedLoss).toBe(300);
    expect(sale.gain).toBe(0);
    expect(sale.acb).toBe(1800);
    expect(sale.changeInAcb).toBe(-1200);
  });

  it('denies part of the loss when fewer shares are held at the end of the window', () => {
    const rows = ledger(
      [
        tx({ date: '2024-01-01', type: 'buy', shares: 100, price: 10 }),
        tx({ date: '2024-05-01', type: 'sell', shares: 100, price: 8 }),
        tx({ date: '2024-05-15', type: 'buy', shares: 40, price: 7 }),
      ],
      {},
      today,
    );
    // loss 200, acquired in window 40, held at end 40 -> 40% denied = 80
    expect(rows[1].deniedLoss).toBe(80);
    expect(rows[1].gain).toBe(-120);
    // the denied 80 carries into the new shares' ACB
    expect(rows[2].acb).toBe(360);
    expect(rows[2].acbPerShare).toBe(9);
  });

  it('allows the loss when nothing is held 30 days after the sale', () => {
    const rows = ledger(
      [
        tx({ date: '2024-05-01', type: 'buy', shares: 10, price: 10 }),
        tx({ date: '2024-05-10', type: 'sell', shares: 10, price: 8 }),
      ],
      {},
      today,
    );
    expect(rows[1].deniedLoss).toBe(0);
    expect(rows[1].gain).toBe(-20);
    expect(rows[1].acb).toBe(0);
  });

  it('marks a loss provisional until 30 days have passed', () => {
    const rows = ledger(
      [
        tx({ date: '2024-05-01', type: 'buy', shares: 10, price: 10 }),
        tx({ date: '2024-05-10', type: 'sell', shares: 5, price: 8 }),
      ],
      {},
      new Date('2024-05-20T00:00:00Z'),
    );
    expect(rows[1].provisional).toBe(true);
  });

  it('applies return of capital and splits', () => {
    const rows = ledger(
      [
        tx({ date: '2024-01-01', type: 'buy', shares: 10, price: 10 }),
        tx({ date: '2024-02-01', type: 'roc', shares: 0, price: 20 }),
        tx({ date: '2024-03-01', type: 'split', shares: 2, price: 0 }),
      ],
      {},
      today,
    );
    expect(rows[1].acb).toBe(80);
    expect(rows[2].shareBalance).toBe(20);
    expect(rows[2].acbPerShare).toBe(4);
  });

  it('flags a sale of more shares than held', () => {
    const rows = ledger([tx({ date: '2024-01-01', type: 'sell', shares: 5, price: 10 })], {}, today);
    expect(rows[0].problem).toBe('oversold');
  });
});

describe('holdings and years', () => {
  it('groups by security and totals gains by year with half taxable', () => {
    const list = holdings(
      [
        tx({ security: 'A', date: '2023-01-01', type: 'buy', shares: 10, price: 10 }),
        tx({ security: 'B', date: '2023-01-01', type: 'buy', shares: 10, price: 10 }),
        tx({ security: 'A', date: '2023-06-01', type: 'sell', shares: 10, price: 15 }),
        tx({ security: 'B', date: '2024-06-01', type: 'sell', shares: 5, price: 20 }),
      ],
      {},
      today,
    );
    expect(list.map(h => h.security)).toEqual(['A', 'B']);
    const years = gainsByYear(list);
    expect(years.map(y => y.year)).toEqual([2024, 2023]);
    expect(years[1].gain).toBe(50);
    expect(years[1].taxable).toBe(25);
    expect(years[0].proceeds).toBe(100);
    expect(years[0].cost).toBe(50);
  });
});

describe('csv', () => {
  it('reads dates in both shapes', () => {
    expect(parseDate('2026-Nov-27')).toBe('2026-11-27');
    expect(parseDate('2026/1/5')).toBe('2026-01-05');
    expect(parseDate('Nov 27')).toBeNull();
  });

  it('round-trips transactions and reports bad lines', () => {
    let id = 0;
    const original = [
      tx({
        date: '2024-01-10',
        type: 'buy',
        shares: 10,
        price: 100,
        currency: 'USD',
        fxRate: 1.34,
        memo: 'RSU, vest',
      }),
      tx({ date: '2024-02-10', type: 'sell', shares: 5, price: 90, commission: 4.95 }),
    ];
    const csv = transactionsCsv(original) + '\nXYZ,someday,Buy,1,1,CAD,,,';
    const { transactions, errors } = parseCsv(csv, () => `i${id++}`);
    expect(transactions).toHaveLength(2);
    expect(transactions[0]).toMatchObject({ type: 'buy', currency: 'USD', fxRate: 1.34, memo: 'RSU, vest' });
    expect(transactions[1]).toMatchObject({ type: 'sell', commission: 4.95 });
    expect(errors).toEqual(['Line 4: the date "someday" isn\'t a date.']);
  });

  it('needs the core columns', () => {
    expect(parseCsv('Date,Shares\n2024-01-01,1', () => 'x').errors[0]).toContain('security, type, price');
  });
});

describe('usdCadOn', () => {
  it('gives up after a week without a rate', () => {
    expect(usdCadOn({ '2024-01-01': 1.3 }, '2024-01-20')).toBeNull();
  });
});
