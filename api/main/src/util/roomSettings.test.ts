import { isBudgetId, parseRoomSettings } from './roomSettings';

describe('parseRoomSettings', () => {
  test('keeps valid settings and fills in missing optional parts', () => {
    expect(
      parseRoomSettings({
        accountTypes: { 'a-1': 'tfsa', b: 'none' },
        tfsa: { year: 2026, room: 7000.456 },
        rrsp: { year: 2025, limit: 21400, earnedIncome: { '2025': 104000 } },
        fhsa: { year: 2024, room: 8000 },
        extra: 'dropped',
      }),
    ).toStrictEqual({
      accountTypes: { 'a-1': 'tfsa', b: 'none' },
      tfsa: { year: 2026, room: 7000.46 },
      rrsp: { year: 2025, limit: 21400, earnedIncome: { '2025': 104000 }, pensionAdjustment: {} },
      fhsa: { year: 2024, room: 8000, contributedBefore: 0 },
      optimizer: null,
      tax: null,
    });
  });

  test('keeps the optimizer inputs', () => {
    const optimizer = {
      province: 'BC',
      year: 'next',
      income: 120000,
      savings: null as number | null,
      retirementIncome: 60000,
      firstHome: false,
      soon: 2500,
      extra: 'dropped',
    };
    expect(parseRoomSettings({ accountTypes: {}, optimizer }).optimizer).toStrictEqual({
      province: 'BC',
      year: 'next',
      income: 120000,
      savings: null,
      retirementIncome: 60000,
      firstHome: false,
      soon: 2500,
    });
  });

  test('keeps the tax estimate inputs', () => {
    expect(
      parseRoomSettings({
        accountTypes: {},
        tax: { province: 'ON', employment: { '2026': 98000.123 }, withheld: { '2026': 21000 }, extra: 1 },
      }).tax,
    ).toStrictEqual({
      province: 'ON',
      employment: { '2026': 98000.12 },
      other: {},
      rrsp: {},
      fhsa: {},
      withheld: { '2026': 21000 },
    });
    expect(parseRoomSettings({ accountTypes: {}, tax: { rrsp: { '2025': 5000 } } }).tax?.province).toBeNull();
  });

  test('null starting figures stay null', () => {
    expect(parseRoomSettings({ accountTypes: {}, tfsa: null, rrsp: null, fhsa: null })).toStrictEqual({
      accountTypes: {},
      tfsa: null,
      rrsp: null,
      fhsa: null,
      optimizer: null,
      tax: null,
    });
  });

  test.each([
    ['not an object', 'x'],
    ['an unknown account type', { accountTypes: { a: 'rrif' } }],
    ['a strange account id', { accountTypes: { 'a b': 'tfsa' } }],
    ['a negative amount', { tfsa: { year: 2026, room: -1 } }],
    ['a text amount', { tfsa: { year: 2026, room: '7000' } }],
    ['a year that is not a year', { tfsa: { year: 26, room: 7000 } }],
    ['earned income for a non-year', { rrsp: { year: 2025, limit: 1, earnedIncome: { abc: 1 } } }],
    [
      'an optimizer province without brackets',
      { optimizer: { province: 'QC', year: 'next', firstHome: false } },
    ],
    [
      'an optimizer year that is not current or next',
      { optimizer: { province: 'BC', year: 2027, firstHome: false } },
    ],
    ['a tax province without brackets', { tax: { province: 'QC' } }],
    ['a negative tax amount', { tax: { withheld: { '2026': -5 } } }],
    ['tax amounts that are not by year', { tax: { employment: [1, 2] } }],
    [
      'a negative optimizer amount',
      { optimizer: { province: 'BC', year: 'next', firstHome: false, income: -1 } },
    ],
    [
      'too many accounts',
      { accountTypes: Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`a${i}`, 'tfsa'])) },
    ],
  ])('refuses %s', (_, input) => {
    expect(() => parseRoomSettings(input)).toThrow();
  });
});

describe('isBudgetId', () => {
  test('accepts YNAB ids and refuses anything else', () => {
    expect(isBudgetId('0b6c5e0e-0f4f-4d6f-9b4e-1c2d3e4f5a6b')).toBe(true);
    expect(isBudgetId('last-used')).toBe(true);
    expect(isBudgetId('a#b')).toBe(false);
    expect(isBudgetId(null)).toBe(false);
  });
});
