import YNAB, { ALL_HISTORY } from './Ynab';

// Since May 2026 YNAB's transaction lists stop a year back unless `since_date` is given, which left starting
// balances (often all of a tracking account's value) out of net worth.
describe('YNAB transaction requests ask for the whole history', () => {
  function client() {
    const ynab = new YNAB({ clientId: 'id', clientSecret: 'secret' });
    const get = jest
      .spyOn((ynab as unknown as { api: { get: jest.Mock } }).api, 'get')
      .mockResolvedValue({ data: { data: { transactions: [], server_knowledge: 7 } } });
    return { ynab, get };
  }

  test('getTransactionsDelta, first download and later deltas', async () => {
    const { ynab, get } = client();
    await ynab.getTransactionsDelta('plan', 'token');
    await ynab.getTransactionsDelta('plan', 'token', 42);
    expect(get.mock.calls[0][0]).toBe(`/budgets/plan/transactions?since_date=${ALL_HISTORY}`);
    expect(get.mock.calls[1][0]).toBe(
      `/budgets/plan/transactions?since_date=${ALL_HISTORY}&last_knowledge_of_server=42`,
    );
  });
});
