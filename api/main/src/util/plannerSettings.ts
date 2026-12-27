/**
 * Retirement planner settings as the web app sends them: the user's birth year, retirement and plan-to ages,
 * any figures they typed over YNAB's, return and tax assumptions, CPP and OAS, and their what-if scenarios.
 * Everything is checked and rebuilt here before it is saved, so only these fields, with sensible values, reach
 * the database. No YNAB data is saved: figures left blank are worked out from YNAB each visit.
 */
export type ChangeKind = 'saving' | 'spending' | 'cost' | 'windfall' | 'retireAge' | 'returnRate';

export interface PlanChange {
  kind: ChangeKind;
  amount: number;
  fromAge: number;
  toAge: number | null;
}

export interface Scenario {
  id: string;
  name: string;
  on: boolean;
  changes: PlanChange[];
}

export interface Pension {
  monthly: number;
  startAge: number;
}

export interface PlannerSettings {
  birthYear: number | null;
  retireAge: number;
  planToAge: number;
  startingBalance: number | null;
  monthlySaving: number | null;
  annualSpending: number | null;
  includeCash: boolean;
  returnRate: number;
  volatility: number;
  withdrawalTax: number;
  cpp: Pension;
  oas: Pension;
  scenarios: Scenario[];
}

const MAX_SCENARIOS = 5;
const MAX_CHANGES = 8;
const MAX_AMOUNT = 100_000_000;
const KINDS: ChangeKind[] = ['saving', 'spending', 'cost', 'windfall', 'retireAge', 'returnRate'];

const bad = (message: string) => ({ code: 400, message });

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function number(value: unknown, name: string, min: number, max: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw bad(`${name} must be a number from ${min} to ${max}`);
  }
  return Math.round(value * 100) / 100;
}

function wholeNumber(value: unknown, name: string, min: number, max: number) {
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) {
    throw bad(`${name} must be a whole number from ${min} to ${max}`);
  }
  return value as number;
}

const age = (value: unknown, name: string) => wholeNumber(value, name, 15, 110);

function optional<T>(value: unknown, parse: (value: unknown) => T): T | null {
  return value === null || value === undefined ? null : parse(value);
}

function pension(value: unknown, name: string): Pension {
  if (value === undefined || value === null) return { monthly: 0, startAge: 65 };
  if (!isObject(value)) throw bad(`${name} must be an object`);
  return {
    monthly: number(value.monthly ?? 0, `${name}.monthly`, 0, 100_000),
    startAge: wholeNumber(value.startAge ?? 65, `${name}.startAge`, 50, 80),
  };
}

function change(value: unknown): PlanChange {
  if (!isObject(value)) throw bad('Each change must be an object');
  const kind = value.kind;
  if (typeof kind !== 'string' || !KINDS.includes(kind as ChangeKind)) {
    throw bad(`Change kinds are ${KINDS.join(', ')}`);
  }
  return {
    kind: kind as ChangeKind,
    amount: number(value.amount, 'amount', -MAX_AMOUNT, MAX_AMOUNT),
    fromAge: age(value.fromAge, 'fromAge'),
    toAge: optional(value.toAge, v => age(v, 'toAge')),
  };
}

function scenario(value: unknown): Scenario {
  if (!isObject(value)) throw bad('Each scenario must be an object');
  if (typeof value.id !== 'string' || !/^[A-Za-z0-9-]{1,40}$/.test(value.id)) throw bad('Scenario ids are short ids');
  if (typeof value.name !== 'string' || value.name.length > 60) throw bad('Scenario names are up to 60 characters');
  const changes = value.changes ?? [];
  if (!Array.isArray(changes) || changes.length > MAX_CHANGES) throw bad(`Up to ${MAX_CHANGES} changes`);
  return {
    id: value.id,
    name: value.name.trim(),
    on: value.on !== false,
    changes: changes.map(change),
  };
}

export function parsePlannerSettings(input: unknown): PlannerSettings {
  if (!isObject(input)) throw bad('Settings must be an object');
  const thisYear = new Date().getUTCFullYear();

  const scenarios = input.scenarios ?? [];
  if (!Array.isArray(scenarios) || scenarios.length > MAX_SCENARIOS) {
    throw bad(`Up to ${MAX_SCENARIOS} scenarios`);
  }

  return {
    birthYear: optional(input.birthYear, v => wholeNumber(v, 'birthYear', thisYear - 110, thisYear - 15)),
    retireAge: age(input.retireAge ?? 60, 'retireAge'),
    planToAge: age(input.planToAge ?? 95, 'planToAge'),
    startingBalance: optional(input.startingBalance, v => number(v, 'startingBalance', -MAX_AMOUNT, MAX_AMOUNT)),
    monthlySaving: optional(input.monthlySaving, v => number(v, 'monthlySaving', -MAX_AMOUNT, MAX_AMOUNT)),
    annualSpending: optional(input.annualSpending, v => number(v, 'annualSpending', 0, MAX_AMOUNT)),
    includeCash: input.includeCash === true,
    returnRate: number(input.returnRate ?? 5, 'returnRate', -5, 15),
    volatility: number(input.volatility ?? 12, 'volatility', 0, 40),
    withdrawalTax: number(input.withdrawalTax ?? 15, 'withdrawalTax', 0, 60),
    cpp: pension(input.cpp, 'cpp'),
    oas: pension(input.oas, 'oas'),
    scenarios: scenarios.map(scenario),
  };
}
