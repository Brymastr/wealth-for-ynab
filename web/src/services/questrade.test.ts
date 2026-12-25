import { describe, expect, it } from 'vitest';
import { fromQuestrade, transferCheck, type QuestradeActivity } from './questrade';
import type { AcbTransaction } from './acb';

const activity = (partial: Partial<QuestradeActivity>): QuestradeActivity => ({
  account: '123',
  tradeDate: '2026-11-27',
  settlementDate: null,
  type: 'Trades',
  action: 'Buy',
  symbol: 'XYZ',
  description: '',
  quantity: 10,
  price: 16.2,
  grossAmount: 0,
  commission: -4.95,
  netAmount: 0,
  currency: 'USD',
  ...partial,
});

describe('fromQuestrade', () => {
  const activities = [
    activity({ action: 'Sell', quantity: -100, tradeDate: '2026-11-27' }),
    activity({ tradeDate: '2026-11-01' }),
    activity({ tradeDate: '2026-11-01' }),
    activity({
      type: 'Transfers',
      action: 'TF6',
      quantity: 248,
      price: 0,
      commission: 0,
      tradeDate: '2026-11-18',
    }),
    activity({ type: 'Dividends', action: '', quantity: 0 }),
    activity({ type: 'Other', action: 'CON', quantity: 5 }),
  ];

  it('makes buys and sales with steady ids, keeps transfers and others apart', () => {
    const result = fromQuestrade(activities, [], { XYZ: 'Xyz Corp' });
    expect(result.added.map(tx => [tx.date, tx.type, tx.shares, tx.security])).toEqual([
      ['2026-11-01', 'buy', 10, 'Xyz Corp'],
      ['2026-11-01', 'buy', 10, 'Xyz Corp'],
      ['2026-11-27', 'sell', 100, 'Xyz Corp'],
    ]);
    expect(result.added[0]).toMatchObject({
      currency: 'USD',
      commission: 4.95,
      source: 'questrade',
      fxRate: null,
    });
    expect(new Set(result.added.map(tx => tx.id)).size).toBe(3);
    expect(result.transfersIn).toEqual([
      { account: '123', date: '2026-11-18', symbol: 'XYZ', shares: 248, description: '' },
    ]);
    expect(result.other).toHaveLength(1);
  });

  it('adds nothing the second time', () => {
    const first = fromQuestrade(activities, []);
    const second = fromQuestrade(activities, first.added);
    expect(second.added).toEqual([]);
    expect(second.known).toBe(3);
  });
});

it('transferCheck compares shares moved in with RSU and ESPP buys entered', () => {
  const tx = (shares: number, origin: AcbTransaction['origin']): AcbTransaction => ({
    id: String(shares),
    security: 'Xyz Corp',
    date: '2026-11-15',
    type: 'buy',
    shares,
    price: 1,
    currency: 'USD',
    origin,
  });
  expect(
    transferCheck(
      [{ account: '1', date: '2026-11-18', symbol: 'XYZ', shares: 585, description: '' }],
      [tx(337, 'rsu'), tx(248, 'rsu'), tx(5, null)],
      {
        XYZ: 'Xyz Corp',
      },
    ),
  ).toEqual([{ symbol: 'XYZ', security: 'Xyz Corp', movedIn: 585, entered: 585 }]);
});
