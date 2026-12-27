import { describe, expect, test } from 'vitest';
import { activePreset, fits, presetRange, rangeFromQuery, rangeToQuery } from '@/components/Horizon/range';

// month ends from Jan 2022, like a plan's date list
const months = (count: number) =>
  Array.from({ length: count }, (_, i) => new Date(Date.UTC(2022, i + 1, 0)).toISOString().slice(0, 10));

describe('Horizon timeline presets', () => {
  const dates = months(60); // Jan 2022 to Dec 2026

  test('1Y goes back twelve months from the latest, like the current slider', () => {
    expect(presetRange(dates, 12)).toEqual({ startIndex: 47, endIndex: 59 });
    expect(activePreset(dates, { startIndex: 47, endIndex: 59 })?.label).toBe('1Y');
  });

  test('All is the whole plan', () => {
    expect(activePreset(dates, { startIndex: 0, endIndex: 59 })?.label).toBe('All');
  });

  test('a dragged range matches no preset', () => {
    expect(activePreset(dates, { startIndex: 10, endIndex: 40 })).toBeUndefined();
  });

  test('presets longer than the plan are switched off and never match', () => {
    const short = months(8);
    expect(fits(short, 12)).toBe(false);
    expect(fits(short, undefined)).toBe(true);
    expect(activePreset(short, { startIndex: 0, endIndex: 7 })?.label).toBe('All');
  });
});

describe('Horizon range in the address', () => {
  const dates = months(60);

  test('the whole plan leaves the address alone', () => {
    expect(rangeToQuery(dates, { startIndex: 0, endIndex: 59 })).toEqual({});
  });

  test('a range is kept as its first and last months', () => {
    expect(rangeToQuery(dates, { startIndex: 24, endIndex: 59 })).toEqual({ from: '2024-01', to: '2026-12' });
  });

  test('a link opens on its months', () => {
    expect(rangeFromQuery(dates, '2024-01', '2026-12')).toEqual({ startIndex: 24, endIndex: 59 });
  });

  test('months outside the plan fall back to its ends', () => {
    expect(rangeFromQuery(dates, '2019-05', '2030-01')).toEqual({ startIndex: 0, endIndex: 59 });
    expect(rangeFromQuery(dates, '2025-06')).toEqual({ startIndex: 41, endIndex: 59 });
  });

  test('a link without a range, or a malformed one, asks for nothing', () => {
    expect(rangeFromQuery(dates)).toBeUndefined();
    expect(rangeFromQuery(dates, 'soon', ['2024-01'])).toBeUndefined();
    expect(rangeFromQuery([], '2024-01', '2024-06')).toBeUndefined();
  });

  test('a range shorter than the handles allow grows to three months', () => {
    expect(rangeFromQuery(dates, '2024-03', '2024-03')).toEqual({ startIndex: 26, endIndex: 29 });
    expect(rangeFromQuery(dates, '2026-12', '2026-12')).toEqual({ startIndex: 56, endIndex: 59 });
  });

  test('a range given backwards is turned around', () => {
    expect(rangeFromQuery(dates, '2026-01', '2024-01')).toEqual({ startIndex: 24, endIndex: 48 });
  });
});
