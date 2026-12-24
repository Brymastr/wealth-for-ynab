// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import DateSlider from '@/components/General/DateSlider/DateSlider.vue';
import type { DateRangeIndices } from '@/types';

function monthEnds(count: number) {
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(2026, i + 1, 0)).toISOString().slice(0, 10),
  );
}

async function pickPreset(count: number, label: string) {
  const dates = monthEnds(count);
  const wrapper = mount(DateSlider, {
    props: { dates, selectedStartIndex: 0, selectedEndIndex: dates.length - 1 },
  });
  // start from a narrower range, so every preset changes something
  const all = wrapper.findAll('.buttons > div');
  await all.find(b => b.text() === '3M')!.trigger('click');
  await all.find(b => b.text() === label)!.trigger('click');
  const emitted = wrapper.emitted('dateSelected') as DateRangeIndices[][];
  return { dates, range: emitted[emitted.length - 1][0] };
}

describe('Date slider presets', () => {
  it('starts 1Y at the first month when the plan has less than a year of history', async () => {
    const { dates, range } = await pickPreset(8, '1Y');
    expect(range).toEqual({ startIndex: 0, endIndex: dates.length - 1 });
  });

  it('starts 6M at the first month when the plan has less than six months', async () => {
    const { dates, range } = await pickPreset(5, '6M');
    expect(range).toEqual({ startIndex: 0, endIndex: dates.length - 1 });
  });

  it('still picks the last 12 months on a longer plan', async () => {
    const { dates, range } = await pickPreset(30, '1Y');
    expect(range).toEqual({ startIndex: dates.length - 13, endIndex: dates.length - 1 });
  });
});
