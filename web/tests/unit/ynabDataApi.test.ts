import { YnabDataApi } from '@/api/YnabDataApi';
import type { WorthDate } from '@/types';

describe('getMonthlyNetWorth', () => {
  afterEach(() => vi.unstubAllGlobals());

  // The API's last month is the current one, so far. It used to be dropped, which hid today's balances.
  test('keeps every month, the current one included', async () => {
    const months: WorthDate[] = [
      { date: '2026-10-31', worth: 12000 },
      { date: '2026-11-30', worth: 12500 },
      { date: '2026-12-31', worth: 13000 },
    ];
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(months), { status: 200 }));
    vi.stubGlobal('fetch', fetch);

    const result = await new YnabDataApi('token').getMonthlyNetWorth('plan');

    const [url, init] = fetch.mock.calls[0];
    expect(url).toMatch(/\/ynab\/budgets\/plan\/netWorth\/month\?includePrevious=true$/);
    expect(init.method).toBe('GET');
    expect(init.headers['wealth-session-token']).toBe('token');
    expect(result).toEqual(months);
  });
});
