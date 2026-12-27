import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import type { BudgetDetail } from 'ynab';
import { apiUrl } from './constants';
import type { AskExchange, AskResponse } from '@/askTypes';
import type {
  Budget,
  CashFlowData,
  IncomeTransaction,
  RegisteredData,
  RoomSettings,
  WorthDate,
} from '@/types';

export class YnabDataApi {
  private client: AxiosInstance;
  constructor(token: string) {
    const baseConfig: AxiosRequestConfig = {
      baseURL: `${apiUrl}/ynab`,
      headers: { 'wealth-session-token': token },
    };
    this.client = axios.create(baseConfig);
  }

  private async get<T>(url: string) {
    return this.client.get<T>(url);
  }

  private async put<T>(url: string, body: unknown) {
    return this.client.put<T>(url, body);
  }

  private async post<T>(url: string, body: unknown) {
    return this.client.post<T>(url, body);
  }

  private mapToWealthBudget(budgetDetail: BudgetDetail): Budget {
    const budget: Budget = {
      id: budgetDetail.id,
      name: budgetDetail.name,
      lastModified: budgetDetail.last_modified_on as string,
      firstMonth: budgetDetail.first_month as string,
      lastMonth: budgetDetail.last_month as string,
    };

    return budget;
  }

  public async getBudgets() {
    const budgets = await this.get<BudgetDetail[]>('/budgets');
    const mapped = budgets.data.map(budget => this.mapToWealthBudget(budget));
    return mapped;
  }

  public async getMonthlyNetWorth(budgetId: string) {
    // The last month is the current one, so far; it ends at today's balances.
    const response = await this.get<WorthDate[]>(`/budgets/${budgetId}/netWorth/month?includePrevious=true`);
    return response.data;
  }

  public async getIncome(budgetId: string) {
    const response = await this.get<IncomeTransaction[]>(`/budgets/${budgetId}/income`);
    return response.data;
  }

  /** Every account, and the transactions of the accounts named (none when the list is empty). */
  public async getRegistered(budgetId: string, accountIds: string[]) {
    const query = accountIds.length > 0 ? `?accountIds=${accountIds.map(encodeURIComponent).join(',')}` : '';
    const response = await this.get<RegisteredData>(`/budgets/${budgetId}/registered${query}`);
    return response.data;
  }

  /** The last two years of cash movements and today's cash balance, for the forecast. */
  public async getCashFlow(budgetId: string) {
    const response = await this.get<CashFlowData>(`/budgets/${budgetId}/cash-flow`);
    return response.data;
  }

  /** The contribution room settings saved for this plan on the user's account, or null. */
  public async getRoomSettings(budgetId: string) {
    const response = await this.get<{ settings: RoomSettings | null }>(`/budgets/${budgetId}/room-settings`);
    return response.data.settings;
  }

  public async putRoomSettings(budgetId: string, settings: RoomSettings) {
    const response = await this.put<{ settings: RoomSettings }>(
      `/budgets/${budgetId}/room-settings`,
      settings,
    );
    return response.data.settings;
  }

  /** Deletes everything the app stores about the signed-in user, their session included, which signs them out. */
  public async deleteUserData() {
    await this.client.delete('/user-data');
  }

  /** Asks Claude a question about this plan, with up to three earlier questions and answers for context. */
  public async ask(budgetId: string, question: string, history: AskExchange[]) {
    const response = await this.post<AskResponse>(`/budgets/${budgetId}/ask`, { question, history });
    return response.data;
  }
}

/** The error message the API sent back, when it sent one. */
export function apiErrorMessage(error: unknown): string | undefined {
  if (!axios.isAxiosError(error)) return undefined;
  const message = (error.response?.data as { message?: unknown } | undefined)?.message;
  return typeof message === 'string' ? message : undefined;
}

export const useYnabDataApi = (sessionToken: string) => new YnabDataApi(sessionToken);

// async function get<T>(url: string): Promise<AxiosResponse<T>> {
//   const { getToken } = useSession();
//   const baseConfig: AxiosRequestConfig = {
//     baseURL: `${apiUrl}/ynab`,
//     headers: { 'wealth-session-token': getToken.value ?? '' },
//   };
//   const ynab = axios.create(baseConfig);
//   return ynab.get<T>(url);
// }

// async function getBudgets(): Promise<BudgetDetail[]> {
//   const response = await get<BudgetDetail[]>('/budgets');
//   await
//   return response.data;
// }

// async function getAccounts(budgetId: string) {
//   const response = await get<Account[]>(`/budgets/${budgetId}/accounts`);
//   return response.data;
// }

// async function getDailyNetWorth(budgetId: string) {
//   const response = await get<WorthDate[]>(`/budgets/${budgetId}/netWorth/day?includePrevious=true`);
//   response.data.pop();
//   return response.data;
// }

// async function getMonthlyNetWorth(budgetId: string) {
//   const response = await get<WorthDate[]>(`/budgets/${budgetId}/netWorth/month?includePrevious=true`);
//   response.data.pop();
//   return response.data;
// }

// async function getAnnualNetWorth(budgetId: string) {
//   const response = await get<WorthDate[]>(`/budgets/${budgetId}/netWorth/year?includePrevious=true`);
//   response.data.pop();
//   return response.data;
// }

// export default function useYnab() {
//   return { getBudgets, getAccounts, getAnnualNetWorth, getMonthlyNetWorth, getDailyNetWorth };
// }
