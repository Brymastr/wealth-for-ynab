import { describe, expect, test } from 'vitest';
import { monthEndAfter, projectNetWorth } from '@/services/projection';
import type { WorthDate } from '@/types';

const history = (worths: number[]): WorthDate[] =>
  worths.map((worth, i) => ({ date: monthEndAfter('2025-12-31', i), worth }));

describe('monthEndAfter', () => {
  test('steps month ends, across years and short months', () => {
    expect(monthEndAfter('2026-12-31', 1)).toBe('2027-01-31');
    expect(monthEndAfter('2026-12-31', 2)).toBe('2027-02-28');
    expect(monthEndAfter('2027-01-31', 1)).toBe('2027-02-28');
    expect(monthEndAfter('2027-11-30', 3)).toBe('2028-02-29');
  });
});

describe('projectNetWorth', () => {
  test('a steady plan keeps its pace with no spread', () => {
    const projected = projectNetWorth(history([1000, 1100, 1200, 1300, 1400]), 3);
    expect(projected).toEqual([
      { date: '2026-05-31', worth: 1500, low: 1500, high: 1500 },
      { date: '2026-06-30', worth: 1600, low: 1600, high: 1600 },
      { date: '2026-07-31', worth: 1700, low: 1700, high: 1700 },
    ]);
  });

  test('the band widens with the square root of the months ahead', () => {
    // changes of +100 and +300 alternate: mean 200, standard deviation about 109.5
    const projected = projectNetWorth(history([0, 100, 400, 500, 800, 900, 1200]), 4);
    const spreads = projected.map(({ worth, high }) => high - worth);
    expect(projected[0].worth).toBe(1400);
    expect(spreads[0]).toBeCloseTo(109.54, 1);
    expect(spreads[3]).toBeCloseTo(spreads[0] * 2, 1);
    for (const month of projected) expect(month.worth - month.low).toBeCloseTo(month.high - month.worth, 2);
  });

  test('only the last year sets the pace', () => {
    const flatThenRising = [...Array(12).fill(500), ...Array.from({ length: 13 }, (_, i) => 500 + i * 50)];
    expect(projectNetWorth(history(flatThenRising), 1)[0].worth).toBe(500 + 12 * 50 + 50);
  });

  test('a plan with under four months projects nothing', () => {
    expect(projectNetWorth(history([1, 2, 3]))).toEqual([]);
  });
});
