import { createClient, type HttpClient } from './http';
import { apiUrl } from './constants';
import type { PlannerSettings } from '@/services/retirement';

/** The retirement planner's settings, saved on the user's account (no YNAB data is sent or kept). */
export class PlannerApi {
  private client: HttpClient;
  constructor(token: string) {
    this.client = createClient({ baseURL: `${apiUrl}/ynab`, headers: { 'wealth-session-token': token } });
  }

  /** The settings saved for this plan on the user's account, or null when there are none. */
  public async getSettings(budgetId: string) {
    const response = await this.client.get<{ settings: PlannerSettings | null }>(
      `/budgets/${encodeURIComponent(budgetId)}/planner-settings`,
    );
    return response.data.settings;
  }

  public async putSettings(budgetId: string, settings: PlannerSettings) {
    const response = await this.client.put<{ settings: PlannerSettings }>(
      `/budgets/${encodeURIComponent(budgetId)}/planner-settings`,
      settings,
    );
    return response.data.settings;
  }
}
