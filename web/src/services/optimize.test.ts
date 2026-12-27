import { describe, expect, it } from 'vitest';
import { combinedBrackets, incomeTax, marginalRate } from './tax';
import {
  deductionAboveRate,
  monthlyTargets,
  monthsLeft,
  optimizeContributions,
  type OptimizeInput,
} from './optimize';

const base: OptimizeInput = {
  province: 'BC',
  year: 2027,
  income: 120000,
  savings: 40000,
  retirementIncome: 60000,
  firstHome: false,
  soon: 0,
  room: { tfsa: 10000, rrsp: 30000, fhsa: null },
};

describe('tax', () => {
  it('merges federal and BC brackets', () => {
    const brackets = combinedBrackets('BC');
    expect(brackets[0]).toEqual({ upTo: 50363, rate: 0.196 });
    expect(marginalRate(110000, 'BC')).toBe(0.31); // 20.5% + 10.5%
    expect(marginalRate(120000, 'BC')).toBe(0.3829); // 26% + 12.29%
  });

  it('adds up bracket tax', () => {
    expect(incomeTax(50000, 'BC')).toBe(9800);
    expect(incomeTax(0, 'ON')).toBe(0);
  });
});

describe('deductionAboveRate', () => {
  it('stops where the rate falls to the threshold', () => {
    // BC at 120,000: 38.29%, then 32.79% and 31% down to 100,728, 28.2% (20.5 + 7.7) below it, which is also
    // the rate on 60,000 in retirement
    expect(deductionAboveRate(120000, 'BC', marginalRate(60000, 'BC'))).toBe(120000 - 100728);
  });

  it('is zero when the rate now is no higher than in retirement', () => {
    expect(deductionAboveRate(55000, 'BC', marginalRate(55000, 'BC'))).toBe(0);
  });
});

describe('optimizeContributions', () => {
  it('fills the RRSP to the break-even point, then the TFSA, then more RRSP', () => {
    const result = optimizeContributions(base);
    expect(result.rrspWorthDeducting).toBe(19272);
    expect(result.steps.map(({ destination, reason, amount }) => [destination, reason, amount])).toEqual([
      ['rrsp', 'rrsp-deduct', 19272],
      ['tfsa', 'tfsa', 10000],
      ['rrsp', 'rrsp-later', 10728],
    ]);
    expect(result.totals).toEqual({ fhsa: 0, rrsp: 30000, tfsa: 10000, taxable: 0 });
    expect(result.deducted).toBe(19272);
    expect(result.refund).toBe(Math.round(incomeTax(120000, 'BC') - incomeTax(120000 - 19272, 'BC')));
    expect(result.room.rrsp.left).toBe(0);
  });

  it('puts money needed soon in the TFSA first, and the FHSA before the RRSP', () => {
    const result = optimizeContributions({ ...base, firstHome: true, soon: 5000, savings: 20000 });
    expect(result.steps.map(({ destination, amount }) => [destination, amount])).toEqual([
      ['tfsa', 5000],
      ['fhsa', 8000],
      ['rrsp', 7000],
    ]);
    expect(result.room.fhsa.estimated).toBe(true);
  });

  it('skips the RRSP deduction when retirement income is taxed as high', () => {
    const result = optimizeContributions({ ...base, retirementIncome: 200000, savings: 15000 });
    expect(result.rrspWorthDeducting).toBe(0);
    expect(result.totals.tfsa).toBe(10000);
    expect(result.steps[1]).toMatchObject({ destination: 'rrsp', reason: 'rrsp-later', amount: 5000 });
    expect(result.refund).toBe(0);
  });

  it('sends what fits nowhere to a regular account', () => {
    const result = optimizeContributions({ ...base, savings: 50000 });
    expect(result.totals.taxable).toBe(10000);
  });
});

describe('monthly targets', () => {
  it('counts the months left in each window', () => {
    const dec27 = new Date(2026, 11, 27);
    expect(monthsLeft('tfsa', 2026, dec27)).toBe(1);
    expect(monthsLeft('rrsp', 2026, dec27)).toBe(3);
    expect(monthsLeft('rrsp', 2027, dec27)).toBe(12);
    expect(monthsLeft('tfsa', 2027, dec27)).toBe(12);
    expect(monthsLeft('rrsp', 2026, new Date(2027, 2, 5))).toBe(0);
  });

  it('rounds up so the months cover the total', () => {
    expect(monthlyTargets({ fhsa: 8000, rrsp: 19272, tfsa: 10000, taxable: 0 }, 12)).toEqual({
      fhsa: 667,
      rrsp: 1606,
      tfsa: 834,
      taxable: 0,
    });
  });
});
