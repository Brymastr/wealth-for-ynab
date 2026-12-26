import { isRefreshToken, normalize, windows } from './questrade';

test('windows splits a range into 31-day pieces that cover every day once', () => {
  expect(windows('2026-01-01', '2026-03-05')).toStrictEqual([
    ['2026-01-01', '2026-01-31'],
    ['2026-02-01', '2026-03-03'],
    ['2026-03-04', '2026-03-05'],
  ]);
  expect(windows('2026-01-01', '2026-01-01')).toStrictEqual([['2026-01-01', '2026-01-01']]);
});

test('normalize keeps known fields and trims dates', () => {
  expect(
    normalize('123', {
      tradeDate: '2026-11-27T00:00:00.000000-05:00',
      settlementDate: '2026-11-28T00:00:00.000000-05:00',
      type: 'Trades',
      action: 'Sell',
      symbol: 'XYZ',
      quantity: -100,
      price: 16.2,
      commission: -4.95,
      currency: 'USD',
      extra: 'x',
    }),
  ).toStrictEqual({
    account: '123',
    tradeDate: '2026-11-27',
    settlementDate: '2026-11-28',
    type: 'Trades',
    action: 'Sell',
    symbol: 'XYZ',
    description: '',
    quantity: -100,
    price: 16.2,
    grossAmount: 0,
    commission: -4.95,
    netAmount: 0,
    currency: 'USD',
  });
});

test('isRefreshToken', () => {
  expect(isRefreshToken('aSdF_1234-qwerTY')).toBe(true);
  expect(isRefreshToken('short')).toBe(false);
  expect(isRefreshToken('has spaces in it here')).toBe(false);
});
