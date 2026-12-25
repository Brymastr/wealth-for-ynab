/**
 * CRA dollar limits for registered accounts.
 *
 * TFSA and RRSP limits are from CRA's "MP, DB, RRSP, DPSP, ALDA, TFSA limits, YMPE and the YAMPE" page
 * (https://www.canada.ca/en/revenue-agency/services/tax/registered-plans-administrators/pspa/mp-rrsp-dpsp-tfsa-limits-ympe.html),
 * as it stood when modified on 2026-12-01. FHSA limits are from "Participating in your FHSAs"
 * (https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/first-home-savings-account/contributing-your-fhsa.html).
 * Add each new year's row when CRA publishes it (usually in November).
 */
export const LIMITS_SOURCE_DATE = '2026-12-01';

export const LIMIT_SOURCES = {
  limits:
    'https://www.canada.ca/en/revenue-agency/services/tax/registered-plans-administrators/pspa/mp-rrsp-dpsp-tfsa-limits-ympe.html',
  tfsa: 'https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/tax-free-savings-account/contributing/calculate-room.html',
  rrsp: 'https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/rrsps-related-plans/contributing-a-rrsp-prpp/contributions-affect-your-rrsp-prpp-deduction-limit.html',
  fhsa: 'https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/first-home-savings-account/contributing-your-fhsa.html',
} as const;

/** The TFSA started in 2009. */
export const TFSA_FIRST_YEAR = 2009;

const tfsaLimits: Record<number, number> = {
  2009: 5000,
  2010: 5000,
  2011: 5000,
  2012: 5000,
  2013: 5500,
  2014: 5500,
  2015: 10000,
  2016: 5500,
  2017: 5500,
  2018: 5500,
  2019: 6000,
  2020: 6000,
  2021: 6000,
  2022: 6000,
  2023: 6500,
  2024: 7000,
  2025: 7000,
  2026: 7000,
  2027: 7500,
};

const rrspLimits: Record<number, number> = {
  2009: 21000,
  2010: 22000,
  2011: 22450,
  2012: 22970,
  2013: 23820,
  2014: 24270,
  2015: 24930,
  2016: 25370,
  2017: 26010,
  2018: 26230,
  2019: 26500,
  2020: 27230,
  2021: 27830,
  2022: 29210,
  2023: 30780,
  2024: 31560,
  2025: 32490,
  2026: 33810,
  2027: 35390,
  2028: 36390,
};

/** RRSP room grows by this share of the previous year's earned income, up to the year's dollar limit. */
export const RRSP_EARNED_INCOME_RATE = 0.18;
/** Contributions over the RRSP deduction limit by more than this are taxed 1% a month. */
export const RRSP_EXCESS_BUFFER = 2000;
/** A contribution in the first 60 days of a year can be deducted for the year before. */
export const RRSP_FIRST_DAYS = 60;

export const FHSA_FIRST_YEAR = 2023;
export const FHSA_ANNUAL_LIMIT = 8000;
export const FHSA_MAX_CARRY_FORWARD = 8000;
export const FHSA_LIFETIME_LIMIT = 40000;

export interface YearLimit {
  amount: number;
  /** False when CRA hasn't published this year's limit yet, so the latest published one stands in. */
  published: boolean;
}

function lookup(table: Record<number, number>, year: number, firstYear: number): YearLimit {
  if (year < firstYear) return { amount: 0, published: true };
  if (table[year] !== undefined) return { amount: table[year], published: true };
  const latest = Math.max(...Object.keys(table).map(Number));
  return { amount: table[latest], published: false };
}

export const tfsaLimit = (year: number) => lookup(tfsaLimits, year, TFSA_FIRST_YEAR);
export const rrspLimit = (year: number) => lookup(rrspLimits, year, 1957);

/** TFSA room for someone who has never contributed, from `firstYear` through `throughYear`. */
export function tfsaRoomSince(firstYear: number, throughYear: number) {
  let room = 0;
  for (let year = Math.max(firstYear, TFSA_FIRST_YEAR); year <= throughYear; year++) {
    room += tfsaLimit(year).amount;
  }
  return room;
}
