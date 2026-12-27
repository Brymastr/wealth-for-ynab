import { describe, expect, it } from 'vitest';
import { FEDERAL, PROVINCES, incomeTax } from './tax';
import {
  bracketTax,
  cppContributions,
  eiPremium,
  estimateTax,
  federalBpa,
  grossFromTakeHome,
  ontarioHealthPremium,
  ontarioSurtax,
  provincialBpa,
  summarizeTaxYear,
  type TaxEstimateInput,
} from './taxEstimate';

const base: TaxEstimateInput = {
  province: 'ON',
  employment: 100000,
  other: 0,
  capitalGain: 0,
  rrsp: 0,
  fhsa: 0,
};

describe('bracketTax', () => {
  it('taxes each slice at its rate', () => {
    expect(bracketTax(0, FEDERAL)).toBe(0);
    expect(bracketTax(58523, FEDERAL)).toBeCloseTo(8193.22, 2);
    expect(bracketTax(100000, FEDERAL)).toBeCloseTo(58523 * 0.14 + (100000 - 58523) * 0.205, 2);
  });

  it('adds up to the combined bracket tax in tax.ts', () => {
    for (const province of ['ON', 'BC', 'PE'] as const)
      for (const income of [30000, 90000, 250000])
        expect(bracketTax(income, FEDERAL) + bracketTax(income, PROVINCES[province].brackets)).toBeCloseTo(
          incomeTax(income, province),
          1,
        );
  });
});

describe('basic personal amounts', () => {
  it('phases the federal amount down between the top two bracket starts', () => {
    expect(federalBpa(100000)).toBe(16452);
    expect(federalBpa(181440)).toBe(16452);
    expect(federalBpa((181440 + 258482) / 2)).toBeCloseTo((16452 + 14829) / 2, 2);
    expect(federalBpa(500000)).toBe(14829);
  });

  it('uses each province’s amount, Yukon follows federal and Manitoba phases out', () => {
    expect(provincialBpa('ON', 300000)).toBe(12989);
    expect(provincialBpa('AB', 50000)).toBe(22769);
    expect(provincialBpa('YT', 500000)).toBe(14829);
    expect(provincialBpa('MB', 150000)).toBe(15780);
    expect(provincialBpa('MB', 300000)).toBeCloseTo(7890, 2);
    expect(provincialBpa('MB', 450000)).toBe(0);
  });
});

describe('CPP and EI', () => {
  it('stops at the yearly maximums', () => {
    expect(cppContributions(200000)).toEqual({ base: 3519.45, enhanced: 711, cpp2: 416, total: 4646.45 });
    expect(eiPremium(200000)).toBe(1123.07);
  });

  it('has nothing under the basic exemption', () => {
    expect(cppContributions(3000).total).toBe(0);
    expect(cppContributions(53500)).toEqual({ base: 2475, enhanced: 500, cpp2: 0, total: 2975 });
    expect(eiPremium(10000)).toBe(163);
  });
});

describe('Ontario surtax and health premium', () => {
  it('adds 20% and then 36% of basic Ontario tax over the thresholds', () => {
    expect(ontarioSurtax(5000)).toBe(0);
    expect(ontarioSurtax(6818)).toBe(200);
    expect(ontarioSurtax(10000)).toBeCloseTo((10000 - 5818) * 0.2 + (10000 - 7446) * 0.36, 2);
  });

  it('follows the premium schedule', () => {
    expect(ontarioHealthPremium(20000)).toBe(0);
    expect(ontarioHealthPremium(25000)).toBe(300);
    expect(ontarioHealthPremium(40000)).toBe(450);
    expect(ontarioHealthPremium(49000)).toBe(600);
    expect(ontarioHealthPremium(72500)).toBe(725);
    expect(ontarioHealthPremium(150000)).toBe(750);
    expect(ontarioHealthPremium(500000)).toBe(900);
  });
});

describe('estimateTax', () => {
  it('works out an Ontario employee at $100,000 by hand', () => {
    const estimate = estimateTax(base);
    expect(estimate.cppDeduction).toBe(1127);
    expect(estimate.taxableIncome).toBe(98873);
    expect(estimate.federal.bracketTax).toBeCloseTo(16464.97, 2);
    expect(estimate.federal.credits).toBeCloseTo(3163.37, 2);
    expect(estimate.federal.tax).toBeCloseTo(13301.6, 2);
    expect(estimate.provincial.bracketTax).toBeCloseTo(6837.35, 2);
    expect(estimate.provincial.credits).toBeCloseTo(890.39, 2);
    expect(estimate.provincial.surtax).toBeCloseTo(25.79, 2);
    expect(estimate.provincial.healthPremium).toBe(750);
    expect(estimate.provincial.tax).toBeCloseTo(6722.75, 2);
    expect(estimate.tax).toBeCloseTo(20024.35, 2);
    expect(estimate.cpp).toBe(4646.45);
    expect(estimate.ei).toBe(1123.07);
    expect(estimate.marginalRate).toBeCloseTo(0.205 + 0.0915, 4);
  });

  it('has no surtax or premium outside Ontario', () => {
    const estimate = estimateTax({ ...base, province: 'BC' });
    expect(estimate.provincial.surtax).toBe(0);
    expect(estimate.provincial.healthPremium).toBe(0);
    expect(estimate.provincial.tax).toBeGreaterThan(0);
  });

  it('owes nothing under the basic personal amount', () => {
    const estimate = estimateTax({ ...base, province: 'AB', employment: 0, other: 15000 });
    expect(estimate.tax).toBe(0);
    expect(estimate.averageRate).toBe(0);
  });

  it('taxes half a capital gain and nothing for a loss', () => {
    expect(estimateTax({ ...base, capitalGain: 10000 }).taxableGain).toBe(5000);
    const loss = estimateTax({ ...base, capitalGain: -10000 });
    expect(loss.taxableGain).toBe(0);
    expect(loss.tax).toBe(estimateTax(base).tax);
  });

  it('never deducts more than the income', () => {
    const estimate = estimateTax({ ...base, employment: 0, other: 5000, rrsp: 20000, fhsa: 8000 });
    expect(estimate.taxableIncome).toBe(0);
  });
});

describe('summarizeTaxYear', () => {
  it('prices the RRSP and FHSA deductions and the capital gains', () => {
    const summary = summarizeTaxYear({ ...base, rrsp: 10000, fhsa: 8000, capitalGain: 20000 }, 25000);
    const withoutDeductions = estimateTax({ ...base, capitalGain: 20000 }).tax;
    const withoutGains = estimateTax({ ...base, rrsp: 10000, fhsa: 8000 }).tax;
    expect(summary.deductionSaving).toBeCloseTo(withoutDeductions - summary.estimate.tax, 2);
    expect(summary.gainsTax).toBeCloseTo(summary.estimate.tax - withoutGains, 2);
    // the deductions come off at about the marginal rate
    expect(summary.deductionSaving / 18000).toBeGreaterThan(0.29);
    expect(summary.deductionSaving / 18000).toBeLessThan(0.44);
    expect(summary.balance).toBeCloseTo(25000 - summary.estimate.tax, 2);
  });

  it('has no balance without tax withheld', () => {
    expect(summarizeTaxYear(base, null).balance).toBeNull();
  });
});

describe('grossFromTakeHome', () => {
  it('finds the gross pay that leaves the take-home after tax, CPP and EI', () => {
    const gross = grossFromTakeHome(70000, 'BC');
    const estimate = estimateTax({ ...base, province: 'BC', employment: gross });
    expect(gross - estimate.tax - estimate.cpp - estimate.ei).toBeCloseTo(70000, -1);
    expect(gross).toBeGreaterThan(90000);
    expect(grossFromTakeHome(0, 'BC')).toBe(0);
  });
});
