/**
 * A rough Canadian income tax estimate for one tax year: federal and provincial bracket tax, less the basic
 * personal amount and the CPP, EI and Canada employment amount credits, plus the Ontario surtax and Ontario Health
 * Premium. It also works out what RRSP and FHSA deductions save and what capital gains add. It's an estimate on
 * 2026 rules, not a tax return or tax advice.
 *
 * Brackets come from tax.ts. Credit amounts, the Ontario surtax and health premium, CPP and EI are from CRA's
 * "T4127 Payroll Deductions Formulas" for 2026 (122nd edition, January 1, 2026, with the 123rd edition's July
 * changes for BC's lowest rate and Newfoundland and Labrador's basic personal amount) and CRA's 2026 CPP and EI
 * pages, as they stood on ESTIMATE_SOURCE_DATE. PEI's surtax ended in 2024, so there's none. Quebec isn't
 * covered (Revenu Québec runs its own return).
 *
 * Left out: the Ontario and BC low-income tax reductions, the age, pension, disability, tuition, medical and
 * donation credits, dividends and the dividend tax credit, OAS clawback, the alternative minimum tax, other
 * deductions (union dues, child care, moving), and anything else on a return that isn't named above.
 */
import { FEDERAL, PROVINCES, TAX_YEAR, marginalRate, type Bracket, type Province } from './tax';

/** The year whose rules this estimate uses. Other years are estimated on these rules too. */
export const ESTIMATE_RULES_YEAR = TAX_YEAR;
/** When the figures below were last checked against CRA's pages. */
export const ESTIMATE_SOURCE_DATE = '2026-11-09';

export const ESTIMATE_SOURCES = {
  payroll:
    'https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4127-payroll-deductions-formulas/t4127-jul/t4127-jul-payroll-deductions-formulas.html',
  brackets:
    'https://www.canada.ca/en/revenue-agency/services/tax/individuals/tax-rates-brackets/current-year.html',
  cpp: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/canada-pension-plan-cpp/cpp-contribution-rates-maximums-exemptions.html',
  ei: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/employment-insurance-ei/ei-premium-rates-maximums.html',
  gains:
    'https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/t4037/capital-gains.html',
} as const;

/** Half of a net capital gain is taxable. */
export const CAPITAL_GAINS_INCLUSION = 0.5;

/** The federal basic personal amount: the full amount up to `phaseOutFrom`, falling to `min` at `phaseOutTo`. */
export const FEDERAL_BPA = { max: 16452, min: 14829, phaseOutFrom: 181440, phaseOutTo: 258482 };
/** The federal rate on non-refundable credits (the lowest bracket rate). */
export const FEDERAL_CREDIT_RATE = FEDERAL[0].rate;
export const CANADA_EMPLOYMENT_AMOUNT = 1501;

/** Each province's basic personal amount and the rate its credits are worth (its lowest bracket rate). */
export const PROVINCIAL_BPA: Record<Province, number> = {
  AB: 22769,
  BC: 13216,
  MB: 15780,
  NB: 13664,
  NL: 13094,
  NS: 11932,
  NT: 18198,
  NU: 19659,
  ON: 12989,
  PE: 15000,
  SK: 20381,
  YT: FEDERAL_BPA.max,
};

/** Manitoba's basic personal amount shrinks to nothing between these net incomes. */
export const MANITOBA_BPA_PHASE_OUT = { from: 200000, to: 400000 };

/** Ontario surtax: 20% of basic Ontario tax over the first threshold, plus 36% over the second. */
export const ONTARIO_SURTAX = [
  { over: 5818, rate: 0.2 },
  { over: 7446, rate: 0.36 },
];

/** Ontario Health Premium bands on taxable income: the premium is the lesser of `cap` and `base + rate × (income − from)`. */
export const ONTARIO_HEALTH_PREMIUM = [
  { from: 20000, base: 0, rate: 0.06, cap: 300 },
  { from: 36000, base: 300, rate: 0.06, cap: 450 },
  { from: 48000, base: 450, rate: 0.25, cap: 600 },
  { from: 72000, base: 600, rate: 0.25, cap: 750 },
  { from: 200000, base: 750, rate: 0.25, cap: 900 },
];

export const CPP = {
  /** Year's maximum pensionable earnings, and the second ceiling for CPP2. */
  ympe: 74600,
  yampe: 85000,
  exemption: 3500,
  /** The base part is a credit; the first enhancement and CPP2 are deductions from income. */
  baseRate: 0.0495,
  enhancedRate: 0.01,
  cpp2Rate: 0.04,
};

export const EI = { maxInsurable: 68900, rate: 0.0163 };

export interface TaxEstimateInput {
  province: Province;
  /** Gross employment income (T4 box 14). CPP, EI and the Canada employment amount are worked out from it. */
  employment: number;
  /** Other fully taxable income: interest, self-employment profit, rental income, RRSP withdrawals. */
  other: number;
  /** Net capital gain for the year (losses negative). Only half of a gain is taxed; a net loss adds nothing. */
  capitalGain: number;
  rrsp: number;
  fhsa: number;
}

export interface ProvincialTax {
  bracketTax: number;
  credits: number;
  surtax: number;
  healthPremium: number;
  tax: number;
}

export interface TaxEstimate {
  taxableGain: number;
  /** Employment, other income and the taxable part of capital gains. */
  totalIncome: number;
  /** RRSP and FHSA deductions, capped at total income, plus the CPP enhancement deduction. */
  deductions: number;
  cppDeduction: number;
  taxableIncome: number;
  federal: { bracketTax: number; credits: number; tax: number };
  provincial: ProvincialTax;
  /** Federal plus provincial income tax, surtax and health premium. */
  tax: number;
  /** CPP and EI taken off pay. Not income tax, shown alongside it. */
  cpp: number;
  ei: number;
  /** Tax as a share of total income. */
  averageRate: number;
  /** Combined bracket rate on the next dollar of taxable income. */
  marginalRate: number;
}

const round = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Tax on `income` from one set of brackets. */
export function bracketTax(income: number, brackets: Bracket[]) {
  let tax = 0;
  let from = 0;
  for (const { upTo, rate } of brackets) {
    if (income <= from) break;
    tax += (Math.min(income, upTo) - from) * rate;
    from = upTo;
  }
  return round(tax);
}

/** The federal basic personal amount at a net income. Yukon's follows it. */
export function federalBpa(netIncome: number) {
  const { max, min, phaseOutFrom, phaseOutTo } = FEDERAL_BPA;
  const share = clamp((netIncome - phaseOutFrom) / (phaseOutTo - phaseOutFrom), 0, 1);
  return round(max - (max - min) * share);
}

export function provincialBpa(province: Province, netIncome: number) {
  if (province === 'YT') return federalBpa(netIncome);
  if (province === 'MB') {
    const { from, to } = MANITOBA_BPA_PHASE_OUT;
    return round(PROVINCIAL_BPA.MB * (1 - clamp((netIncome - from) / (to - from), 0, 1)));
  }
  return PROVINCIAL_BPA[province];
}

/** Employee CPP on employment income: the base part (a credit) and the enhanced parts (a deduction). */
export function cppContributions(employment: number) {
  const pensionable = clamp(employment, 0, CPP.ympe) - CPP.exemption;
  const contributory = Math.max(0, pensionable);
  const base = round(contributory * CPP.baseRate);
  const enhanced = round(contributory * CPP.enhancedRate);
  const cpp2 = round((clamp(employment, CPP.ympe, CPP.yampe) - CPP.ympe) * CPP.cpp2Rate);
  return { base, enhanced, cpp2, total: round(base + enhanced + cpp2) };
}

export function eiPremium(employment: number) {
  return round(clamp(employment, 0, EI.maxInsurable) * EI.rate);
}

export function ontarioSurtax(basicOntarioTax: number) {
  return round(
    ONTARIO_SURTAX.reduce((sum, { over, rate }) => sum + Math.max(0, basicOntarioTax - over) * rate, 0),
  );
}

export function ontarioHealthPremium(taxableIncome: number) {
  let premium = 0;
  for (const band of ONTARIO_HEALTH_PREMIUM)
    if (taxableIncome > band.from)
      premium = Math.min(band.cap, band.base + band.rate * (taxableIncome - band.from));
  return round(premium);
}

/** The estimate for one year. Negative amounts are treated as zero (except a capital loss, which adds nothing). */
export function estimateTax(input: TaxEstimateInput): TaxEstimate {
  const employment = Math.max(0, input.employment);
  const other = Math.max(0, input.other);
  const taxableGain = round(Math.max(0, input.capitalGain) * CAPITAL_GAINS_INCLUSION);
  const totalIncome = round(employment + other + taxableGain);

  const cpp = cppContributions(employment);
  const ei = eiPremium(employment);
  const cppDeduction = round(cpp.enhanced + cpp.cpp2);
  const deductions = round(
    Math.min(totalIncome, Math.max(0, input.rrsp) + Math.max(0, input.fhsa) + cppDeduction),
  );
  const taxableIncome = round(totalIncome - deductions);

  // credits the federal and provincial returns share: CPP base contributions and EI premiums
  const payrollCredits = cpp.base + ei;

  const federalBracket = bracketTax(taxableIncome, FEDERAL);
  const federalCredits = round(
    (federalBpa(taxableIncome) + payrollCredits + Math.min(CANADA_EMPLOYMENT_AMOUNT, employment)) *
      FEDERAL_CREDIT_RATE,
  );
  const federalTax = round(Math.max(0, federalBracket - federalCredits));

  const brackets = PROVINCES[input.province].brackets;
  const provincialBracket = bracketTax(taxableIncome, brackets);
  const provincialCredits = round(
    (provincialBpa(input.province, taxableIncome) + payrollCredits) * brackets[0].rate,
  );
  const basic = round(Math.max(0, provincialBracket - provincialCredits));
  const surtax = input.province === 'ON' ? ontarioSurtax(basic) : 0;
  const healthPremium = input.province === 'ON' ? ontarioHealthPremium(taxableIncome) : 0;
  const provincialTax = round(basic + surtax + healthPremium);

  const tax = round(federalTax + provincialTax);
  return {
    taxableGain,
    totalIncome,
    deductions,
    cppDeduction,
    taxableIncome,
    federal: { bracketTax: federalBracket, credits: federalCredits, tax: federalTax },
    provincial: {
      bracketTax: provincialBracket,
      credits: provincialCredits,
      surtax,
      healthPremium,
      tax: provincialTax,
    },
    tax,
    cpp: cpp.total,
    ei,
    averageRate: totalIncome > 0 ? tax / totalIncome : 0,
    marginalRate: marginalRate(taxableIncome, input.province),
  };
}

export interface TaxYearSummary {
  estimate: TaxEstimate;
  /** What the RRSP and FHSA deductions take off the tax. */
  deductionSaving: number;
  /** What the year's capital gains add to the tax. */
  gainsTax: number;
  /** Tax withheld less the estimate: positive is a refund, negative is a balance owing. Null when not entered. */
  balance: number | null;
}

export function summarizeTaxYear(input: TaxEstimateInput, withheld: number | null): TaxYearSummary {
  const estimate = estimateTax(input);
  const withoutDeductions = estimateTax({ ...input, rrsp: 0, fhsa: 0 });
  const withoutGains = estimateTax({ ...input, capitalGain: 0 });
  return {
    estimate,
    deductionSaving: round(withoutDeductions.tax - estimate.tax),
    gainsTax: round(estimate.tax - withoutGains.tax),
    balance: withheld === null ? null : round(withheld - estimate.tax),
  };
}

/**
 * A guess at gross employment income from take-home pay: the income whose pay after this estimate's tax, CPP and
 * EI comes to `takeHome`. Other things taken off a paycheque (benefits, a pension plan, union dues, share
 * purchases) make the real figure higher.
 */
export function grossFromTakeHome(takeHome: number, province: Province) {
  if (takeHome <= 0) return 0;
  const net = (gross: number) => {
    const estimate = estimateTax({ province, employment: gross, other: 0, capitalGain: 0, rrsp: 0, fhsa: 0 });
    return gross - estimate.tax - estimate.cpp - estimate.ei;
  };
  let low = takeHome;
  let high = takeHome * 3 + 10000;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (net(middle) < takeHome) low = middle;
    else high = middle;
  }
  return Math.round(high);
}
