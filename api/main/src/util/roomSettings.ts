/**
 * Contribution room settings as the web app sends them. Everything is checked and rebuilt here before it is
 * saved, so only these fields, with sensible values, reach the database.
 */
export type RoomType = 'tfsa' | 'rrsp' | 'fhsa';

export interface RoomSettings {
  accountTypes: Record<string, RoomType | 'none'>;
  tfsa: { year: number; room: number } | null;
  rrsp: {
    year: number;
    limit: number;
    earnedIncome: Record<string, number>;
    pensionAdjustment: Record<string, number>;
  } | null;
  fhsa: { year: number; room: number; contributedBefore: number } | null;
  optimizer: OptimizerSettings | null;
  tax: TaxSettings | null;
}

/** The contribution optimizer's inputs (the web app's OptimizerSettings). */
export interface OptimizerSettings {
  province: string;
  year: 'current' | 'next';
  income: number | null;
  savings: number | null;
  retirementIncome: number | null;
  firstHome: boolean;
  soon: number;
}

/**
 * The tax estimate's inputs (the web app's TaxSettings): a province, and amounts by tax year that the user typed
 * in over the figures it starts from.
 */
export interface TaxSettings {
  province: string | null;
  employment: Record<string, number>;
  other: Record<string, number>;
  rrsp: Record<string, number>;
  fhsa: Record<string, number>;
  withheld: Record<string, number>;
}

/** Provinces and territories the optimizer has tax brackets for (Quebec isn't one). */
const PROVINCES = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'SK', 'YT'];

const MAX_ACCOUNTS = 200;
const MAX_AMOUNT = 100_000_000;
const ACCOUNT_TYPES = ['tfsa', 'rrsp', 'fhsa', 'none'];

const bad = (message: string) => ({ code: 400, message });

/** A plan id from the URL: YNAB uses UUIDs, and "last-used" or "default" stand in for one. */
export function isBudgetId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(value);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function year(value: unknown, name: string) {
  if (!Number.isInteger(value) || (value as number) < 1957 || (value as number) > 2100) {
    throw bad(`${name} must be a year`);
  }
  return value as number;
}

function amount(value: unknown, name: string) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_AMOUNT) {
    throw bad(`${name} must be a dollar amount`);
  }
  return Math.round(value * 100) / 100;
}

function amountsByYear(value: unknown, name: string) {
  if (value === undefined || value === null) return {};
  if (!isObject(value) || Object.keys(value).length > 100) throw bad(`${name} must be amounts by year`);
  const result: Record<string, number> = {};
  for (const [key, entry] of Object.entries(value)) {
    result[String(year(Number(key), name))] = amount(entry, name);
  }
  return result;
}

function optionalAmount(value: unknown, name: string) {
  return value === null || value === undefined ? null : amount(value, name);
}

function parseOptimizer(value: unknown): OptimizerSettings | null {
  if (value === null || value === undefined) return null;
  if (!isObject(value)) throw bad('optimizer must be an object or null');
  if (typeof value.province !== 'string' || !PROVINCES.includes(value.province))
    throw bad('optimizer.province must be a province or territory code');
  if (value.year !== 'current' && value.year !== 'next') throw bad('optimizer.year is current or next');
  if (typeof value.firstHome !== 'boolean') throw bad('optimizer.firstHome must be true or false');
  return {
    province: value.province,
    year: value.year,
    income: optionalAmount(value.income, 'optimizer.income'),
    savings: optionalAmount(value.savings, 'optimizer.savings'),
    retirementIncome: optionalAmount(value.retirementIncome, 'optimizer.retirementIncome'),
    firstHome: value.firstHome,
    soon: amount(value.soon ?? 0, 'optimizer.soon'),
  };
}

function parseTax(value: unknown): TaxSettings | null {
  if (value === null || value === undefined) return null;
  if (!isObject(value)) throw bad('tax must be an object or null');
  const province = value.province ?? null;
  if (province !== null && (typeof province !== 'string' || !PROVINCES.includes(province)))
    throw bad('tax.province must be a province or territory code');
  return {
    province,
    employment: amountsByYear(value.employment, 'tax.employment'),
    other: amountsByYear(value.other, 'tax.other'),
    rrsp: amountsByYear(value.rrsp, 'tax.rrsp'),
    fhsa: amountsByYear(value.fhsa, 'tax.fhsa'),
    withheld: amountsByYear(value.withheld, 'tax.withheld'),
  };
}

export function parseRoomSettings(input: unknown): RoomSettings {
  if (!isObject(input)) throw bad('Settings must be an object');

  const accountTypes: Record<string, RoomType | 'none'> = {};
  const types = input.accountTypes ?? {};
  if (!isObject(types) || Object.keys(types).length > MAX_ACCOUNTS)
    throw bad('accountTypes must be an object');
  for (const [accountId, type] of Object.entries(types)) {
    if (!/^[A-Za-z0-9-]{1,64}$/.test(accountId)) throw bad('Account ids must be YNAB ids');
    if (typeof type !== 'string' || !ACCOUNT_TYPES.includes(type))
      throw bad('Account types are tfsa, rrsp, fhsa or none');
    accountTypes[accountId] = type as RoomType | 'none';
  }

  const { tfsa, rrsp, fhsa } = input;
  if (tfsa !== null && tfsa !== undefined && !isObject(tfsa)) throw bad('tfsa must be an object or null');
  if (rrsp !== null && rrsp !== undefined && !isObject(rrsp)) throw bad('rrsp must be an object or null');
  if (fhsa !== null && fhsa !== undefined && !isObject(fhsa)) throw bad('fhsa must be an object or null');

  return {
    accountTypes,
    tfsa: isObject(tfsa)
      ? { year: year(tfsa.year, 'tfsa.year'), room: amount(tfsa.room, 'tfsa.room') }
      : null,
    rrsp: isObject(rrsp)
      ? {
          year: year(rrsp.year, 'rrsp.year'),
          limit: amount(rrsp.limit, 'rrsp.limit'),
          earnedIncome: amountsByYear(rrsp.earnedIncome, 'rrsp.earnedIncome'),
          pensionAdjustment: amountsByYear(rrsp.pensionAdjustment, 'rrsp.pensionAdjustment'),
        }
      : null,
    fhsa: isObject(fhsa)
      ? {
          year: year(fhsa.year, 'fhsa.year'),
          room: amount(fhsa.room, 'fhsa.room'),
          contributedBefore: amount(fhsa.contributedBefore ?? 0, 'fhsa.contributedBefore'),
        }
      : null,
    optimizer: parseOptimizer(input.optimizer),
    tax: parseTax(input.tax),
  };
}
