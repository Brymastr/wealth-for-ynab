import { describe, expect, it } from 'vitest';
import {
  GOOD_ENOUGH,
  emptyPlannerSettings,
  earliestWorkingAge,
  fireNumber,
  marketDraws,
  planInputs,
  projectPlan,
  scenarioPreset,
  successAt,
  withScenario,
  yearFlows,
  yearReturn,
  ynabFigures,
  type PlanInputs,
  type Scenario,
} from './retirement';
import type { StatsAccount, StatsMonth } from '@/statsTypes';

const inputs = (changes: Partial<PlanInputs> = {}): PlanInputs => ({
  age: 35,
  retireAge: 60,
  planToAge: 95,
  startingBalance: 200_000,
  monthlySaving: 2_000,
  annualSpending: 50_000,
  returnRate: 5,
  volatility: 12,
  withdrawalTax: 15,
  cpp: { monthly: 0, startAge: 65 },
  oas: { monthly: 0, startAge: 65 },
  ...changes,
});

const draws = marketDraws(400, 80, 7);
const scenario = (changes: Scenario['changes']): Scenario => ({ id: 's', name: 'S', on: true, changes });

describe('yearReturn', () => {
  it('averages close to the chosen return', () => {
    const many = marketDraws(1, 20_000, 3)[0];
    const average = many.reduce((total, draw) => total + yearReturn(draw, 5, 12), 0) / many.length;
    expect(average).toBeCloseTo(0.05, 2);
  });

  it('is the chosen return every year with no volatility', () => {
    expect(yearReturn(2.5, 4, 0)).toBeCloseTo(0.04, 10);
  });
});

describe('yearFlows', () => {
  it('saves before retirement and withdraws, grossed up for tax, after', () => {
    const flows = yearFlows(inputs());
    expect(flows[0]).toEqual({ age: 35, lump: 0, flow: 24_000 });
    expect(flows.find(({ age }) => age === 60)?.flow).toBeCloseTo(-50_000 / 0.85, 5);
    expect(flows[flows.length - 1].age).toBe(94);
  });

  it('takes CPP and OAS off withdrawals from their start ages', () => {
    const flows = yearFlows(
      inputs({ withdrawalTax: 0, cpp: { monthly: 1000, startAge: 65 }, oas: { monthly: 700, startAge: 70 } }),
    );
    expect(flows.find(({ age }) => age === 64)?.flow).toBe(-50_000);
    expect(flows.find(({ age }) => age === 65)?.flow).toBe(-38_000);
    expect(flows.find(({ age }) => age === 70)?.flow).toBe(-29_600);
  });

  it('applies changes for the ages they cover', () => {
    const flows = yearFlows(inputs({ withdrawalTax: 0 }), [
      { kind: 'saving', amount: -500, fromAge: 40, toAge: 44 },
      { kind: 'spending', amount: 200, fromAge: 50, toAge: null },
      { kind: 'cost', amount: 30_000, fromAge: 45, toAge: null },
      { kind: 'windfall', amount: 100_000, fromAge: 70, toAge: null },
    ]);
    const at = (age: number) => flows.find(flow => flow.age === age)!;
    expect(at(39).flow).toBe(24_000);
    expect(at(40).flow).toBe(18_000);
    expect(at(45)).toEqual({ age: 45, lump: -30_000, flow: 24_000 });
    expect(at(50).flow).toBe(21_600);
    expect(at(60).flow).toBe(-52_400);
    expect(at(70).lump).toBe(100_000);
  });

  it("doesn't top up savings when pensions cover more than spending", () => {
    const flows = yearFlows(inputs({ annualSpending: 10_000, cpp: { monthly: 2000, startAge: 60 } }));
    expect(flows.find(({ age }) => age === 60)?.flow).toBe(0);
  });
});

describe('projectPlan', () => {
  it('compounds exactly with no volatility', () => {
    const result = projectPlan(
      inputs({ volatility: 0, monthlySaving: 0, retireAge: 95, returnRate: 10, age: 60, planToAge: 62 }),
      draws,
    );
    expect(result.points.map(({ p50 }) => p50)).toEqual([200_000, 220_000, 242_000]);
    expect(result.success).toBe(1);
  });

  it('runs out when spending is far beyond the savings', () => {
    const result = projectPlan(
      inputs({ startingBalance: 0, monthlySaving: 100, annualSpending: 80_000 }),
      draws,
    );
    expect(result.success).toBe(0);
    expect(result.runsOutAge).not.toBeNull();
    expect(result.earliestAge).toBeNull();
  });

  it('finds the earliest age that works nine times in ten', () => {
    const plan = inputs();
    const earliest = earliestWorkingAge(plan, [], draws)!;
    expect(earliest).toBeGreaterThan(plan.age);
    expect(successAt(plan, [], draws, earliest)).toBeGreaterThanOrEqual(GOOD_ENOUGH);
    expect(successAt(plan, [], draws, earliest - 1)).toBeLessThan(GOOD_ENOUGH);
  });

  it('gives the same answer every time for the same draws', () => {
    expect(projectPlan(inputs(), draws)).toEqual(projectPlan(inputs(), draws));
  });

  it('moves the earliest age later for a pay cut and earlier for a windfall', () => {
    const base = projectPlan(inputs(), draws);
    const cut = projectPlan(
      inputs(),
      draws,
      scenario([{ kind: 'saving', amount: -1000, fromAge: 35, toAge: null }]),
    );
    const windfall = projectPlan(
      inputs(),
      draws,
      scenario([{ kind: 'windfall', amount: 300_000, fromAge: 40, toAge: null }]),
    );
    expect(cut.earliestAge!).toBeGreaterThan(base.earliestAge!);
    expect(windfall.earliestAge!).toBeLessThan(base.earliestAge!);
  });

  it('uses a scenario retirement age and return', () => {
    const changed = withScenario(
      inputs(),
      scenario([
        { kind: 'retireAge', amount: 55, fromAge: 35, toAge: null },
        { kind: 'returnRate', amount: 3, fromAge: 35, toAge: null },
      ]),
    );
    expect(changed.retireAge).toBe(55);
    expect(changed.returnRate).toBe(3);
    expect(
      projectPlan(inputs(), draws, scenario([{ kind: 'retireAge', amount: 55, fromAge: 35, toAge: null }]))
        .retireAge,
    ).toBe(55);
  });
});

describe('fireNumber', () => {
  it('is a year of withdrawals at retirement divided by 4%', () => {
    expect(fireNumber(inputs({ withdrawalTax: 0 }))).toBe(1_250_000);
    expect(
      fireNumber(inputs({ withdrawalTax: 0, retireAge: 65, cpp: { monthly: 1000, startAge: 65 } })),
    ).toBe(950_000);
  });
});

describe('planInputs', () => {
  const today = new Date('2026-12-15T12:00:00Z');
  const ynab = { startingBalance: 100_000, monthlySaving: 1500, annualSpending: 40_000 };

  it('needs a birth year', () => {
    expect(planInputs(emptyPlannerSettings(), ynab, today)).toBeNull();
  });

  it("uses YNAB's figures for blanks and the user's where given", () => {
    const settings = { ...emptyPlannerSettings(), birthYear: 1990, monthlySaving: 3000 };
    expect(planInputs(settings, ynab, today)).toMatchObject({
      age: 36,
      startingBalance: 100_000,
      monthlySaving: 3000,
      annualSpending: 40_000,
    });
  });
});

describe('scenarioPreset', () => {
  it('builds presets around the plan', () => {
    expect(scenarioPreset('retireEarly', inputs()).changes[0]).toMatchObject({
      kind: 'retireAge',
      amount: 55,
    });
    expect(scenarioPreset('payCut', inputs()).changes[0]).toMatchObject({ kind: 'saving', amount: -600 });
    expect(scenarioPreset('purchase', inputs()).changes[0]).toMatchObject({ kind: 'cost', fromAge: 40 });
  });
});

describe('ynabFigures', () => {
  const account = (id: string, balance: number, closed = false): StatsAccount => ({
    id,
    name: id,
    type: 'otherAsset',
    onBudget: false,
    closed,
    balance,
    interestRate: null,
    minimumPayment: null,
  });
  const month = (key: string, income: number, spent: number): StatsMonth => ({
    month: key,
    income,
    spending: { groceries: spent },
    savedToTracking: 0,
    balances: {},
  });

  it('adds up invested accounts and averages the last finished months', () => {
    const data = {
      accounts: [
        account('tfsa', 50_000),
        account('brokerage', 30_000),
        account('chequing', 5_000),
        account('old', 9, true),
      ],
      months: [month('2026-10', 6000, 4000), month('2026-11', 6000, 5000), month('2026-12', 9000, 100)],
    };
    const groups = {
      tfsa: 'registered',
      brokerage: 'investments',
      chequing: 'cash',
      old: 'investments',
    } as const;
    const today = new Date('2026-12-15T12:00:00');
    expect(ynabFigures(data, groups, false, today)).toEqual({
      startingBalance: 80_000,
      monthlySaving: 1500,
      annualSpending: 54_000,
      months: 2,
    });
    expect(ynabFigures(data, groups, true, today).startingBalance).toBe(85_000);
  });
});
