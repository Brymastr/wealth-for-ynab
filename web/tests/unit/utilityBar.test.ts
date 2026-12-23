// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { ref } from 'vue';

const setDateRange = vi.fn();

vi.mock('@/composables/netWorth', () => ({
  default: () => ({
    loadData: vi.fn(),
    reloadText: ref('Refresh'),
    spinLoadingIcon: ref(false),
    setDateRange,
  }),
}));

vi.mock('@/composables/backend', () => ({
  default: () => ({
    activeBackend: ref({ loadingNetWorthStatus: ref('ready') }),
  }),
}));

import NetWorthUtilityBar from '@/components/NetWorth/UtilityBar.vue';
import Underline from '@/components/General/Underline.vue';
import DateSlider from '@/components/General/DateSlider/DateSlider.vue';

const dateList = Array.from({ length: 24 }, (_, i) => {
  const d = new Date(Date.UTC(2024, i + 1, 0));
  return d.toISOString().slice(0, 10);
});

describe('Net Worth utility bar', () => {
  it('opens and closes the date slider when the date range is clicked', async () => {
    const wrapper = mount(NetWorthUtilityBar, {
      props: { dateList, startIndex: 0, endIndex: dateList.length - 1 },
      global: { stubs: { ReloadIcon: true } },
    });

    const slider = wrapper.findComponent(DateSlider);
    expect(slider.exists()).toBe(true);
    expect(slider.element.parentElement?.style.display).toBe('none');

    await wrapper.find('.h-header .h-header').trigger('click');
    expect(slider.element.parentElement?.style.display).toBe('');

    await wrapper.find('.h-header .h-header').trigger('click');
    expect(slider.element.parentElement?.style.display).toBe('none');
  });

  it('passes a chosen range on to the net worth data', async () => {
    const wrapper = mount(NetWorthUtilityBar, {
      props: { dateList, startIndex: 0, endIndex: dateList.length - 1 },
      global: { stubs: { ReloadIcon: true } },
    });

    const threeMonths = wrapper.findAll('.buttons > div').find(b => b.text() === '3M');
    await threeMonths?.trigger('click');
    await wrapper.vm.$nextTick();

    expect(setDateRange).toHaveBeenCalledWith({
      startIndex: dateList.length - 4,
      endIndex: dateList.length - 1,
    });
  });
});

describe('Underline', () => {
  it('uses a colour class written out in full', () => {
    const wrapper = mount(Underline, { props: { color: 'green', level: '400' } });
    expect(wrapper.find('.underline').classes()).toContain('bg-green-400');
  });

  it('falls back to gray-800', () => {
    const wrapper = mount(Underline);
    expect(wrapper.find('.underline').classes()).toContain('bg-gray-800');
  });
});
