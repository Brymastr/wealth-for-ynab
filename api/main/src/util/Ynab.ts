import {
  BudgetSummaryResponse,
  TransactionsResponse,
  TransactionDetail,
  AccountsResponse,
  CategoriesResponse,
  CategoryGroupWithCategories,
  UserResponse,
  BudgetDetail,
  Account,
  User,
} from 'ynab';
import OAuth2Client, { AuthClientConfig, ClientConfig, TokenResponse } from './OAuth2Client';

export interface WorthDate {
  date: string;
  worth: number;
  previous?: WorthDate;
}

export interface Transaction {
  id: string;
  date: string;
  amount: number;
}

export interface PeriodicTransactions {
  [date: string]: Transaction[];
}

export interface PeriodicWorth {
  [date: string]: WorthDate[];
}

/**
 * Since May 2026 (API v1.85) YNAB's transaction lists leave out anything older than a year unless `since_date` is
 * given, so every request here asks for the whole history unless the caller wants less.
 */
export const ALL_HISTORY = '1900-01-01';

export default class YNAB extends OAuth2Client {
  constructor(config: ClientConfig) {
    const authConfig: AuthClientConfig = Object.assign({}, config, {
      authUrl: 'https://app.youneedabudget.com',
      apiUrl: 'https://api.youneedabudget.com/v1',
    });
    super(authConfig);
  }

  public async getUser(accessToken: string): Promise<User> {
    const response = await this.api.get<UserResponse>('/user', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const user = response.data.data.user;
    return user;
  }

  public async getBudgets(accessToken: string): Promise<BudgetDetail[]> {
    const response = await this.api.get<BudgetSummaryResponse>(`/budgets`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const budgets = response.data.data.budgets;
    return budgets;
  }

  public async getAccounts(budgetId: string, accessToken: string): Promise<Account[]> {
    const url = `/budgets/${budgetId}/accounts`;
    const response = await this.api.get<AccountsResponse>(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const accounts = response.data.data.accounts;
    return accounts;
  }

  /** Every transaction in the budget, or only those on or after `sinceDate` (YYYY-MM-DD) when it's given. */
  public async getTransactions(
    budgetId: string,
    accessToken: string,
    sinceDate?: string,
  ): Promise<TransactionDetail[]> {
    const query = `?since_date=${encodeURIComponent(sinceDate || ALL_HISTORY)}`;
    const url = `/budgets/${budgetId}/transactions${query}`;

    const response = await this.api.get<TransactionsResponse>(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const transactions = response.data.data.transactions;
    return transactions;
  }

  /**
   * Every transaction in the budget, or, given the `serverKnowledge` of an earlier call, only those added, changed or
   * deleted since then (deleted ones come back with `deleted: true`). Returns the new server knowledge to pass next time.
   */
  public async getTransactionsDelta(
    budgetId: string,
    accessToken: string,
    serverKnowledge?: number,
  ): Promise<{ transactions: TransactionDetail[]; serverKnowledge: number }> {
    const knowledge = serverKnowledge === undefined ? '' : `&last_knowledge_of_server=${serverKnowledge}`;
    const url = `/budgets/${budgetId}/transactions?since_date=${ALL_HISTORY}${knowledge}`;

    const response = await this.api.get<TransactionsResponse>(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const { transactions, server_knowledge } = response.data.data;
    return { transactions, serverKnowledge: server_knowledge };
  }

  public async getTransactionsByAccount(
    budgetId: string,
    accountId: string,
    accessToken: string,
  ): Promise<TransactionDetail[]> {
    const url = `/budgets/${budgetId}/accounts/${accountId}/transactions?since_date=${ALL_HISTORY}`;

    const response = await this.api.get<TransactionsResponse>(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const transactions = response.data.data.transactions;
    return transactions;
  }

  /** Every category group in the budget, with its categories. */
  public async getCategoryGroups(
    budgetId: string,
    accessToken: string,
  ): Promise<CategoryGroupWithCategories[]> {
    const url = `/budgets/${budgetId}/categories`;
    const response = await this.api.get<CategoriesResponse>(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return response.data.data.category_groups;
  }

  public async getAccessToken(code: string): Promise<TokenResponse> {
    const url = this.buildAccessTokenUrl(code);
    const response = await this.auth.post<TokenResponse>(url);
    return response.data;
  }

  public async refreshAccessToken(refreshToken: string): Promise<TokenResponse> {
    const url = this.buildRefreshTokenUrl(refreshToken);
    const response = await this.auth.post<TokenResponse>(url);
    return response.data;
  }
}
