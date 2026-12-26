// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import type { WorthDate } from '@/types';

vi.mock('@/components/Graphs/NetWorth.vue', () => ({
  default: { name: 'GraphStub', emits: ['dateHighlighted'], template: '<div />' },
}));

import MainSection from '@/components/NetWorth/MainSection.vue';

const series = (values: [string, number][]): WorthDate[] => values.map(([date, worth]) => ({ date, worth }));

describe('net worth summary after new data', () => {
  it('moves to the new latest month when the latest was shown', async () => {
    const wrapper = mount(MainSection, {
      props: {
        netWorth: series([
          ['2026-10-31', 6000],
          ['2026-11-30', 2400],
        ]),
      },
    });
    expect(wrapper.text()).toContain('Nov 2026');

    await wrapper.setProps({
      netWorth: series([
        ['2026-10-31', 16000],
        ['2026-11-30', 56000],
        ['2026-12-31', 14000],
      ]),
    });

    expect(wrapper.text()).toContain('Dec 2026');
    expect(wrapper.text()).toContain('14,000');
  });

  it('keeps a picked month, with its new figure', async () => {
    const wrapper = mount(MainSection, {
      props: {
        netWorth: series([
          ['2026-10-31', 6000],
          ['2026-11-30', 2400],
        ]),
      },
    });
    wrapper
      .findComponent({ name: 'GraphStub' })
      .vm.$emit('dateHighlighted', { date: '2026-10-31', worth: 6000 });
    await wrapper.vm.$nextTick();

    await wrapper.setProps({
      netWorth: series([
        ['2026-10-31', 16000],
        ['2026-11-30', 56000],
        ['2026-12-31', 14000],
      ]),
    });

    expect(wrapper.text()).toContain('Oct 2026');
    expect(wrapper.text()).toContain('16,000');
  });
});
