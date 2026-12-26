import { isIsoDate, MAX_TRANSACTIONS, parseAcbData, valetRates } from './acb';

const tx = (extra: Record<string, unknown> = {}) => ({
  id: 'a1',
  security: 'XYZ',
  date: '2026-11-15',
  type: 'buy',
  shares: 10,
  price: 17.38,
  currency: 'USD',
  ...extra,
});

describe('parseAcbData', () => {
  test('keeps known fields and fills defaults', () => {
    expect(parseAcbData({ transactions: [tx({ extra: 'dropped', origin: 'rsu' })] })).toStrictEqual({
      transactions: [
        {
          id: 'a1',
          security: 'XYZ',
          date: '2026-11-15',
          type: 'buy',
          shares: 10,
          price: 17.38,
          currency: 'USD',
          fxRate: null,
          commission: 0,
          source: 'manual',
          origin: 'rsu',
        },
      ],
      names: {},
    });
  });

  test('keeps symbol names', () => {
    expect(parseAcbData({ transactions: [], names: { 'XYZ.TO': 'Xyz' } }).names).toStrictEqual({ 'XYZ.TO': 'Xyz' });
    expect(() => parseAcbData({ transactions: [], names: { 'a b': 'x' } })).toThrow();
  });

  test.each([
    ['no list', {}],
    ['a bad date', { transactions: [tx({ date: '2026-02-30' })] }],
    ['a bad type', { transactions: [tx({ type: 'short' })] }],
    ['negative shares', { transactions: [tx({ shares: -1 })] }],
    ['text price', { transactions: [tx({ price: '1' })] }],
    ['another currency', { transactions: [tx({ currency: 'EUR' })] }],
    ['duplicate ids', { transactions: [tx(), tx()] }],
    ['an odd id', { transactions: [tx({ id: 'a b' })] }],
    ['too many', { transactions: Array.from({ length: MAX_TRANSACTIONS + 1 }, (_, i) => tx({ id: `t${i}` })) }],
  ])('rejects %s', (_, input) => {
    expect(() => parseAcbData(input)).toThrow();
  });
});

test('isIsoDate', () => {
  expect(isIsoDate('2024-02-29')).toBe(true);
  expect(isIsoDate('2023-02-29')).toBe(false);
  expect(isIsoDate('2024-1-01')).toBe(false);
});

test('valetRates reads observations and skips junk', () => {
  expect(
    valetRates({
      observations: [
        { d: '2026-11-27', FXUSDCAD: { v: '1.4012' } },
        { d: 'bad', FXUSDCAD: { v: '1' } },
        { d: '2026-11-26', FXUSDCAD: { v: 'x' } },
      ],
    }),
  ).toStrictEqual({ '2026-11-27': 1.4012 });
});
