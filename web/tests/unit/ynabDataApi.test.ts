import axios from 'axios';
import { YnabDataApi } from '@/api/YnabDataApi';
import type { WorthDate } from '@/types';

describe('getMonthlyNetWorth', () => {
  afterEach(() => vi.restoreAllMocks());

  // The API's last month is the current one, so far. It used to be dropped, which hid today's balances.
  test('keeps every month, the current one included', async () => {
    const months: WorthDate[] = [
      { date: '2026-10-31', worth: 12000 },
      { date: '2026-11-30', worth: 12500 },
      { date: '2026-12-31', worth: 13000 },
    ];
    const get = vi.fn().mockResolvedValue({ data: [...months] });
    vi.spyOn(axios, 'create').mockReturnValue({ get } as unknown as ReturnType<typeof axios.create>);

    const result = await new YnabDataApi('token').getMonthlyNetWorth('plan');

    expect(get).toHaveBeenCalledWith('/budgets/plan/netWorth/month?includePrevious=true');
    expect(result).toEqual(months);
  });
});
