import axios, { type AxiosInstance } from 'axios';
import { apiUrl } from './constants';
import type { StatsData, StatsSettings } from '@/statsTypes';

/** The stats endpoints: monthly totals for a plan, and the user's stats settings saved on their account. */
export class StatsApi {
  private client: AxiosInstance;
  constructor(token: string) {
    this.client = axios.create({ baseURL: `${apiUrl}/ynab`, headers: { 'wealth-session-token': token } });
  }

  public async getStats(budgetId: string) {
    const response = await this.client.get<StatsData>(`/budgets/${encodeURIComponent(budgetId)}/stats`);
    return response.data;
  }

  /** The settings saved for this plan on the user's account, or null when there are none. */
  public async getSettings(budgetId: string) {
    const response = await this.client.get<{ settings: StatsSettings | null }>(
      `/budgets/${encodeURIComponent(budgetId)}/stats-settings`,
    );
    return response.data.settings;
  }

  public async putSettings(budgetId: string, settings: StatsSettings) {
    const response = await this.client.put<{ settings: StatsSettings }>(
      `/budgets/${encodeURIComponent(budgetId)}/stats-settings`,
      settings,
    );
    return response.data.settings;
  }
}
