import type { AcbTransaction } from '@/services/acb';

/**
 * Sample capital gains history for mock mode. Made up: an employer's shares from RSU vests and ESPP purchases
 * in US dollars, one sale that runs into the superficial loss rule, and a Canadian ETF.
 */
export function sampleAcbTransactions(today = new Date()): AcbTransaction[] {
  const year = today.getUTCFullYear();
  let n = 0;
  const tx = (t: Omit<AcbTransaction, 'id' | 'source'>): AcbTransaction => ({
    id: `sample-${n++}`,
    source: 'sample',
    ...t,
  });
  const employer = 'Sample Motors (SMPL)';
  const etf = 'Index ETF (XYZ.TO)';
  const rows: AcbTransaction[] = [];
  const rates = [1.36, 1.35, 1.37, 1.39];
  const prices = [24.1, 19.9, 21.3, 17.4];

  for (const y of [year - 2, year - 1, year]) {
    [2, 5, 8, 11].forEach((month, q) => {
      const mm = String(month).padStart(2, '0');
      const price = prices[q] + (y - year) * 1.5;
      const rate = rates[q];
      rows.push(
        tx({
          security: employer,
          date: `${y}-${mm}-15`,
          type: 'buy',
          shares: 120,
          price,
          currency: 'USD',
          fxRate: rate,
          origin: 'rsu',
          memo: 'RSU vest',
        }),
      );
      if (month === 5 || month === 11) {
        rows.push(
          tx({
            security: employer,
            date: `${y}-${mm}-20`,
            type: 'buy',
            shares: 300,
            price: price * 0.98,
            currency: 'USD',
            fxRate: rate,
            origin: 'espp',
            memo: 'ESPP purchase',
          }),
          tx({
            security: employer,
            date: `${y}-${mm}-27`,
            type: 'sell',
            shares: 300,
            price: price * (q === 3 ? 0.93 : 1.04),
            currency: 'USD',
            fxRate: rate,
            commission: 4.95,
            memo: 'Sold ESPP shares',
          }),
        );
      }
      if (month === 8) {
        rows.push(
          tx({
            security: employer,
            date: `${y}-${mm}-25`,
            type: 'sell',
            shares: 200,
            price: price * 1.08,
            currency: 'USD',
            fxRate: rate,
            commission: 4.95,
          }),
        );
      }
    });
    rows.push(
      tx({
        security: etf,
        date: `${y}-01-10`,
        type: 'buy',
        shares: 50,
        price: 30 + (y - year) * 2,
        currency: 'CAD',
        commission: 0,
      }),
    );
  }
  rows.push(
    tx({
      security: etf,
      date: `${year - 1}-12-15`,
      type: 'roc',
      shares: 0,
      price: 18.5,
      currency: 'CAD',
      memo: 'Return of capital',
    }),
  );
  rows.push(
    tx({
      security: etf,
      date: `${year}-06-12`,
      type: 'sell',
      shares: 40,
      price: 33.2,
      currency: 'CAD',
      commission: 0,
    }),
  );

  const todayIso = today.toISOString().slice(0, 10);
  return rows.filter(row => row.date <= todayIso);
}
