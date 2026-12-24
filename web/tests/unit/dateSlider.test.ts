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

function mountSlider(count: number) {
  const dates = monthEnds(count);
  const wrapper = mount(DateSlider, {
    props: { dates, selectedStartIndex: 0, selectedEndIndex: dates.length - 1 },
    attachTo: document.body,
  });
  const button = (label: string) => wrapper.findAll('.buttons > button').find(b => b.text() === label)!;
  const lastRange = () => {
    const emitted = wrapper.emitted('dateSelected') as DateRangeIndices[][];
    return emitted[emitted.length - 1][0];
  };
  return { dates, wrapper, button, lastRange };
}

describe('Date slider presets', () => {
  it('switches off presets that reach back past a short plan, and All still picks the whole plan', async () => {
    const { dates, button, lastRange } = mountSlider(8);
    expect(button('1Y').attributes('disabled')).toBeDefined();
    expect(button('6M').attributes('disabled')).toBeUndefined();
    expect(button('3M').attributes('disabled')).toBeUndefined();

    await button('3M').trigger('click');
    expect(lastRange()).toEqual({ startIndex: dates.length - 4, endIndex: dates.length - 1 });
    await button('All Time').trigger('click');
    expect(lastRange()).toEqual({ startIndex: 0, endIndex: dates.length - 1 });
    expect(button('All Time').attributes('aria-pressed')).toBe('true');
    expect(button('1Y').attributes('aria-pressed')).toBe('false');
  });

  it('picks the last 12 months on a longer plan and marks 1Y as picked', async () => {
    const { dates, button, lastRange } = mountSlider(30);
    await button('1Y').trigger('click');
    expect(lastRange()).toEqual({ startIndex: dates.length - 13, endIndex: dates.length - 1 });
    expect(button('1Y').attributes('aria-pressed')).toBe('true');
    expect(button('All Time').attributes('aria-pressed')).toBe('false');
  });
});

describe('Date slider handles', () => {
  it('move a month with the arrow keys and stay three months apart', async () => {
    const { wrapper, lastRange } = mountSlider(12);
    const left = wrapper.find('#left-slider-item');
    await left.trigger('keydown', { key: 'ArrowRight' });
    expect(lastRange()).toEqual({ startIndex: 1, endIndex: 11 });

    await left.trigger('keydown', { key: 'End' });
    expect(lastRange()).toEqual({ startIndex: 8, endIndex: 11 });

    const right = wrapper.find('#right-slider-item');
    await right.trigger('keydown', { key: 'ArrowLeft' });
    expect(lastRange()).toEqual({ startIndex: 8, endIndex: 11 });
    await left.trigger('keydown', { key: 'Home' });
    await right.trigger('keydown', { key: 'PageDown' });
    expect(lastRange()).toEqual({ startIndex: 0, endIndex: 3 });
  });

  it('say which month they are on', () => {
    const { wrapper } = mountSlider(12);
    expect(wrapper.find('#left-slider-item').attributes('aria-valuetext')).toBe('Jan 2026');
    expect(wrapper.find('#right-slider-item').attributes('aria-valuetext')).toBe('Dec 2026');
  });
});
