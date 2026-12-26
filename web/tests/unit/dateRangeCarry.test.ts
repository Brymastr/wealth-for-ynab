import { carryDateRange } from '@/services/helper';

const months = (first: number, count: number) =>
  Array.from({ length: count }, (_, i) => new Date(Date.UTC(2025, first + i, 0)).toISOString().slice(0, 10));

describe('carryDateRange', () => {
  // Dec 2025 to Nov 2026 before, Nov 2025 to Dec 2026 after: older history and a new month both arrived.
  const oldList = months(12, 12);
  const newList = months(11, 14);

  test('no saved range shows everything', () => {
    expect(carryDateRange(newList)).toEqual({ startIndex: 0, endIndex: 13 });
  });

  test('a range over all the months grows with the list', () => {
    expect(carryDateRange(newList, oldList, 0, 11)).toEqual({ startIndex: 0, endIndex: 13 });
  });

  test('a range ending earlier keeps its months', () => {
    // Mar 2026 to Aug 2026
    const carried = carryDateRange(newList, oldList, 3, 8);
    expect([newList[carried.startIndex], newList[carried.endIndex]]).toEqual(['2026-03-31', '2026-08-31']);
  });

  test('a range that ended at the latest month still does', () => {
    const carried = carryDateRange(newList, oldList, 6, 11);
    expect([newList[carried.startIndex], newList[carried.endIndex]]).toEqual(['2026-06-30', '2026-12-31']);
  });

  test('months that are gone fall back to the ends', () => {
    expect(carryDateRange(months(1, 3), oldList, 2, 5)).toEqual({ startIndex: 0, endIndex: 2 });
  });
});
