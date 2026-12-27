import { parsePlannerSettings } from './plannerSettings';

const thisYear = new Date().getUTCFullYear();

describe('parsePlannerSettings', () => {
  test('fills defaults', () => {
    expect(parsePlannerSettings({})).toEqual({
      birthYear: null,
      retireAge: 60,
      planToAge: 95,
      startingBalance: null,
      monthlySaving: null,
      annualSpending: null,
      includeCash: false,
      returnRate: 5,
      volatility: 12,
      withdrawalTax: 15,
      cpp: { monthly: 0, startAge: 65 },
      oas: { monthly: 0, startAge: 65 },
      scenarios: [],
    });
  });

  test('keeps valid settings and drops unknown fields', () => {
    const parsed = parsePlannerSettings({
      birthYear: 1990,
      retireAge: 55,
      monthlySaving: -250,
      cpp: { monthly: 900.5, startAge: 70 },
      sneaky: 'dropped',
      scenarios: [
        {
          id: 'abc-1',
          name: '  Cottage ',
          on: false,
          extra: true,
          changes: [{ kind: 'cost', amount: 80000, fromAge: 45, toAge: null, note: 'dropped' }],
        },
      ],
    });
    expect(parsed).toMatchObject({ birthYear: 1990, retireAge: 55, monthlySaving: -250 });
    expect(parsed.cpp).toEqual({ monthly: 900.5, startAge: 70 });
    expect(parsed).not.toHaveProperty('sneaky');
    expect(parsed.scenarios).toEqual([
      { id: 'abc-1', name: 'Cottage', on: false, changes: [{ kind: 'cost', amount: 80000, fromAge: 45, toAge: null }] },
    ]);
  });

  test('refuses bad values', () => {
    expect(() => parsePlannerSettings([])).toThrow();
    expect(() => parsePlannerSettings({ birthYear: thisYear })).toThrow();
    expect(() => parsePlannerSettings({ retireAge: 61.5 })).toThrow();
    expect(() => parsePlannerSettings({ returnRate: 40 })).toThrow();
    expect(() => parsePlannerSettings({ annualSpending: -1 })).toThrow();
    expect(() => parsePlannerSettings({ cpp: { monthly: 1000, startAge: 90 } })).toThrow();
    expect(() => parsePlannerSettings({ scenarios: [{ id: 'bad id!', name: 'x', changes: [] }] })).toThrow();
    expect(() => parsePlannerSettings({ scenarios: [{ id: 'a', name: 'x', changes: [{ kind: 'yacht', amount: 1, fromAge: 40 }] }] })).toThrow();
    expect(() => parsePlannerSettings({ scenarios: new Array(6).fill({ id: 'a', name: 'x', changes: [] }) })).toThrow();
  });
});
