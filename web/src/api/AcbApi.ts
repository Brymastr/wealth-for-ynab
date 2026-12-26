import axios from 'axios';
import { apiUrl } from './constants';
import type { AcbTransaction, FxRates } from '@/services/acb';

/** Capital gains transactions saved on the user's account, and Bank of Canada exchange rates. */
export class AcbApi {
  private client;
  constructor(token: string) {
    this.client = axios.create({ baseURL: apiUrl, headers: { 'wealth-session-token': token } });
  }

  public async getTransactions() {
    const response = await this.client.get<{ transactions: AcbTransaction[] }>('/ynab/acb');
    return response.data.transactions;
  }

  public async putTransactions(transactions: AcbTransaction[]) {
    const response = await this.client.put<{ transactions: AcbTransaction[] }>('/ynab/acb', { transactions });
    return response.data.transactions;
  }
}

/** Daily USD/CAD rates from the Bank of Canada, through the app's API (2017 onward). */
export async function getUsdCadRates(start: string, end: string): Promise<FxRates> {
  const response = await axios.get<{ rates: FxRates }>(`${apiUrl}/fx/usdcad`, { params: { start, end } });
  return response.data.rates;
}
