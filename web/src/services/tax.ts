/**
 * 2026 personal income tax brackets, federal plus each province and territory, for rough estimates.
 *
 * From CRA's "Current year tax rates and income brackets (2026)" page
 * (https://www.canada.ca/en/revenue-agency/services/tax/individuals/tax-rates-brackets/current-year.html),
 * as it stood when modified on 2026-06-25. Quebec isn't on that page (Revenu Québec sets its rates), so it isn't
 * here. Surtaxes (Ontario, PEI), credits such as the basic personal amount, and clawbacks such as OAS are left
 * out, so these are bracket rates, not a full tax return.
 */
export const TAX_SOURCE =
  'https://www.canada.ca/en/revenue-agency/services/tax/individuals/tax-rates-brackets/current-year.html';
export const TAX_YEAR = 2026;

export type Province = 'AB' | 'BC' | 'MB' | 'NB' | 'NL' | 'NS' | 'NT' | 'NU' | 'ON' | 'PE' | 'SK' | 'YT';

/** A bracket: the rate on income up to `upTo` (and above the bracket before). The last has no limit. */
export interface Bracket {
  upTo: number;
  rate: number;
}

const top = Number.POSITIVE_INFINITY;

export const FEDERAL: Bracket[] = [
  { upTo: 58523, rate: 0.14 },
  { upTo: 117045, rate: 0.205 },
  { upTo: 181440, rate: 0.26 },
  { upTo: 258482, rate: 0.29 },
  { upTo: top, rate: 0.33 },
];

export const PROVINCES: Record<Province, { name: string; brackets: Bracket[] }> = {
  AB: {
    name: 'Alberta',
    brackets: [
      { upTo: 61200, rate: 0.08 },
      { upTo: 154259, rate: 0.1 },
      { upTo: 185111, rate: 0.12 },
      { upTo: 246813, rate: 0.13 },
      { upTo: 370220, rate: 0.14 },
      { upTo: top, rate: 0.15 },
    ],
  },
  BC: {
    name: 'British Columbia',
    brackets: [
      { upTo: 50363, rate: 0.056 },
      { upTo: 100728, rate: 0.077 },
      { upTo: 115648, rate: 0.105 },
      { upTo: 140430, rate: 0.1229 },
      { upTo: 190405, rate: 0.147 },
      { upTo: 265545, rate: 0.168 },
      { upTo: top, rate: 0.205 },
    ],
  },
  MB: {
    name: 'Manitoba',
    brackets: [
      { upTo: 47564, rate: 0.108 },
      { upTo: 101200, rate: 0.1275 },
      { upTo: top, rate: 0.174 },
    ],
  },
  NB: {
    name: 'New Brunswick',
    brackets: [
      { upTo: 52333, rate: 0.094 },
      { upTo: 104666, rate: 0.14 },
      { upTo: 193861, rate: 0.16 },
      { upTo: top, rate: 0.195 },
    ],
  },
  NL: {
    name: 'Newfoundland and Labrador',
    brackets: [
      { upTo: 44678, rate: 0.087 },
      { upTo: 89354, rate: 0.145 },
      { upTo: 159528, rate: 0.158 },
      { upTo: 223340, rate: 0.178 },
      { upTo: 285319, rate: 0.198 },
      { upTo: 570638, rate: 0.208 },
      { upTo: 1141275, rate: 0.213 },
      { upTo: top, rate: 0.218 },
    ],
  },
  NS: {
    name: 'Nova Scotia',
    brackets: [
      { upTo: 30995, rate: 0.0879 },
      { upTo: 61991, rate: 0.1495 },
      { upTo: 97417, rate: 0.1667 },
      { upTo: 157124, rate: 0.175 },
      { upTo: top, rate: 0.21 },
    ],
  },
  NT: {
    name: 'Northwest Territories',
    brackets: [
      { upTo: 53003, rate: 0.059 },
      { upTo: 106009, rate: 0.086 },
      { upTo: 172346, rate: 0.122 },
      { upTo: top, rate: 0.1405 },
    ],
  },
  NU: {
    name: 'Nunavut',
    brackets: [
      { upTo: 55801, rate: 0.04 },
      { upTo: 111602, rate: 0.07 },
      { upTo: 181439, rate: 0.09 },
      { upTo: top, rate: 0.115 },
    ],
  },
  ON: {
    name: 'Ontario',
    brackets: [
      { upTo: 53891, rate: 0.0505 },
      { upTo: 107785, rate: 0.0915 },
      { upTo: 150000, rate: 0.1116 },
      { upTo: 220000, rate: 0.1216 },
      { upTo: top, rate: 0.1316 },
    ],
  },
  PE: {
    name: 'Prince Edward Island',
    brackets: [
      { upTo: 33928, rate: 0.095 },
      { upTo: 65820, rate: 0.1347 },
      { upTo: 106890, rate: 0.166 },
      { upTo: 142520, rate: 0.1762 },
      { upTo: 200000, rate: 0.19 },
      { upTo: top, rate: 0.2 },
    ],
  },
  SK: {
    name: 'Saskatchewan',
    brackets: [
      { upTo: 54532, rate: 0.105 },
      { upTo: 155805, rate: 0.125 },
      { upTo: top, rate: 0.145 },
    ],
  },
  YT: {
    name: 'Yukon',
    brackets: [
      { upTo: 58523, rate: 0.064 },
      { upTo: 117045, rate: 0.09 },
      { upTo: 181440, rate: 0.109 },
      { upTo: 500000, rate: 0.128 },
      { upTo: top, rate: 0.15 },
    ],
  },
};

export const PROVINCE_CODES = Object.keys(PROVINCES).sort((a, b) =>
  PROVINCES[a as Province].name.localeCompare(PROVINCES[b as Province].name),
) as Province[];

export const isProvince = (value: unknown): value is Province =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(PROVINCES, value);

/** Federal and provincial brackets merged into one list of combined rates. */
export function combinedBrackets(province: Province): Bracket[] {
  const provincial = PROVINCES[province].brackets;
  const limits = [...new Set([...FEDERAL, ...provincial].map(({ upTo }) => upTo))].sort((a, b) => a - b);
  const rateAt = (brackets: Bracket[], limit: number) =>
    (brackets.find(({ upTo }) => limit <= upTo) as Bracket).rate;
  return limits.map(upTo => ({
    upTo,
    rate: Math.round((rateAt(FEDERAL, upTo) + rateAt(provincial, upTo)) * 10000) / 10000,
  }));
}

/** Bracket tax on a taxable income, federal plus provincial. */
export function incomeTax(income: number, province: Province) {
  let tax = 0;
  let from = 0;
  for (const { upTo, rate } of combinedBrackets(province)) {
    if (income <= from) break;
    tax += (Math.min(income, upTo) - from) * rate;
    from = upTo;
  }
  return Math.round(tax * 100) / 100;
}

/** The combined rate on the last dollar of a taxable income (the dollar just below it). */
export function marginalRate(income: number, province: Province) {
  const brackets = combinedBrackets(province);
  if (income <= 0) return brackets[0].rate;
  return (brackets.find(({ upTo }) => income <= upTo) as Bracket).rate;
}
