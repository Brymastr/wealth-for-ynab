import { formatCurrency, formatCurrencyCents, formatDate, formatEndOfMonth } from '@/services/helper';

// Pins the output the app showed with numeral and date-fns-timezone, so swapping them for Intl
// keeps every amount and date the same.
describe('formatCurrency', () => {
  test.each([
    [0, '$0'],
    [-0.4, '$0'],
    [1, '$1'],
    [9.99, '$10'],
    [999, '$999'],
    [1234.5, '$1,235'],
    [-1234.5, '-$1,234'],
    [9999, '$9,999'],
    [9999.5, '$10,000'],
    ['5432.1', '$5,432'],
  ])('%s under 10,000 shows whole dollars: %s', (input, expected) => {
    expect(formatCurrency(input)).toBe(expected);
  });

  test.each([
    [10000, '$10k'],
    [-10000, '-$10k'],
    [12345, '$12k'],
    [12500, '$13k'],
    [-12500, '-$12k'],
    [99500, '$100k'],
    [999499, '$999k'],
    [1000000, '$1m'],
    [1500000, '$2m'],
    [-2500000, '-$2m'],
    [123456789, '$123m'],
    [2.5e9, '$3b'],
  ])('%s from 10,000 is abbreviated: %s', (input, expected) => {
    expect(formatCurrency(input)).toBe(expected);
  });

  test('full shows every dollar', () => {
    expect(formatCurrency(123456789, true)).toBe('$123,456,789');
    expect(formatCurrency(-12500, true)).toBe('-$12,500');
  });
});

describe('formatCurrencyCents', () => {
  test.each([
    [0, '$0.00'],
    [-0.004, '$0.00'],
    [3714.789, '$3,714.79'],
    [4002.88, '$4,002.88'],
    [-761.54, '-$761.54'],
    [123456.5, '$123,456.50'],
    ['2158.13', '$2,158.13'],
  ])('%s: %s', (input, expected) => {
    expect(formatCurrencyCents(input)).toBe(expected);
  });
});

describe('formatEndOfMonth', () => {
  test.each([
    ['2026-02-01', '2026-02-28'],
    ['2024-02-15T00:00:00Z', '2024-02-29'],
    ['2026-12-31T23:59:59Z', '2026-12-31'],
  ])('%s: %s', (input, expected) => {
    expect(formatEndOfMonth(input)).toBe(expected);
  });
});

describe('formatDate', () => {
  test('month and year', () => {
    expect(formatDate(new Date(2026, 11, 24))).toBe('Dec 2026');
  });
});
