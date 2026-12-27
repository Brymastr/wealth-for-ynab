import { createClient, http, isHttpError } from './http';
import { apiUrl } from './constants';
import type { AcbTransaction, FxRates } from '@/services/acb';
import type { QuestradeAccount, QuestradeActivity } from '@/services/questrade';

export interface AcbSaved {
  transactions: AcbTransaction[];
  names: Record<string, string>;
}

export interface QuestradeStatus {
  connected: boolean;
  accounts: QuestradeAccount[];
  connectedAt?: number;
}

/** Capital gains transactions saved on the user's account, and the Questrade connection. */
export class AcbApi {
  private client;
  constructor(token: string) {
    this.client = createClient({ baseURL: apiUrl, headers: { 'wealth-session-token': token } });
  }

  public async getSaved() {
    const response = await this.client.get<AcbSaved>('/ynab/acb');
    return { transactions: response.data.transactions ?? [], names: response.data.names ?? {} };
  }

  public async putSaved(saved: AcbSaved) {
    const response = await this.client.put<AcbSaved>('/ynab/acb', saved);
    return response.data;
  }

  public async questradeStatus() {
    return (await this.client.get<QuestradeStatus>('/ynab/questrade')).data;
  }

  public async connectQuestrade(refreshToken: string) {
    return (await this.client.put<QuestradeStatus>('/ynab/questrade', { refreshToken })).data;
  }

  public async disconnectQuestrade() {
    return (await this.client.delete<QuestradeStatus>('/ynab/questrade')).data;
  }

  public async questradeActivities(account: string, start: string, end: string) {
    const response = await this.client.get<{ activities: QuestradeActivity[] }>(
      '/ynab/questrade/activities',
      {
        params: { account, start, end },
      },
    );
    return response.data.activities;
  }
}

/** Daily USD/CAD rates from the Bank of Canada, through the app's API (2017 onward). */
export async function getUsdCadRates(start: string, end: string): Promise<FxRates> {
  const response = await http.get<{ rates: FxRates }>(`${apiUrl}/fx/usdcad`, { params: { start, end } });
  return response.data.rates;
}

/** The message an API error carries, if any. */
export function apiMessage(error: unknown) {
  if (isHttpError(error)) return (error.response?.data as { message?: string } | undefined)?.message;
  return undefined;
}
