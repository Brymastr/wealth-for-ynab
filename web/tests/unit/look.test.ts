// @vitest-environment jsdom
import { LOOK_KEY, lookFromQuery } from '@/composables/look';

describe('lookFromQuery', () => {
  test.each([
    ['?ui=new', 'horizon'],
    ['?ui=horizon', 'horizon'],
    ['?ui=current', 'current'],
    ['?ui=old', 'current'],
    ['?ui=purple', null],
    ['', null],
  ])('%s gives %s', (search, expected) => {
    expect(lookFromQuery(search)).toBe(expected);
  });
});

describe('the look at page load', () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    delete document.documentElement.dataset.ui;
    window.history.replaceState(null, '', '/');
  });

  test('is the current look unless something says otherwise', async () => {
    const { lookAtLoad } = await import('@/composables/look');
    expect(lookAtLoad).toBe('current');
    expect(document.documentElement.dataset.ui).toBe('current');
  });

  test('a ?ui=new link turns Horizon on, keeps it, and leaves the rest of the address alone', async () => {
    window.history.replaceState(null, '', '/app/income?ui=new&x=1#top');
    const { lookAtLoad } = await import('@/composables/look');
    expect(lookAtLoad).toBe('horizon');
    expect(document.documentElement.dataset.ui).toBe('horizon');
    expect(localStorage.getItem(LOOK_KEY)).toBe('horizon');
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(
      '/app/income?x=1#top',
    );
  });

  test('the saved choice holds on later visits, until a ?ui=current link', async () => {
    localStorage.setItem(LOOK_KEY, 'horizon');
    expect((await import('@/composables/look')).lookAtLoad).toBe('horizon');

    vi.resetModules();
    window.history.replaceState(null, '', '/?ui=current');
    expect((await import('@/composables/look')).lookAtLoad).toBe('current');
    expect(localStorage.getItem(LOOK_KEY)).toBe('current');
  });

  test('chart colours follow the look', async () => {
    localStorage.setItem(LOOK_KEY, 'horizon');
    const horizon = await import('@/colors');
    expect(horizon.BLUE).toBe('#ecebe6');
    expect(horizon.FUTURE).toBe('#ff8f6b');

    vi.resetModules();
    localStorage.setItem(LOOK_KEY, 'current');
    const current = await import('@/colors');
    expect(current.BLUE).toBe('#60a5fa');
    expect(current.FUTURE).toBe('#60a5fa');
  });
});
