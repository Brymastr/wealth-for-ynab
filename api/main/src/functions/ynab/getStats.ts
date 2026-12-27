import { planTransactions, ynabClientFactory } from 'util/helpers';
import { LoanFields, toStatsAccounts, toStatsCategories, toStatsMonths } from 'util/stats';
import { getCpi } from 'util/cpi';
import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import { Account } from 'ynab';
import apiGatewayMiddleware from 'middleware/apiGateway';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';

/**
 * For the stats page: the accounts, the categories, monthly totals (income, spending by category, money set
 * aside in tracking accounts, end-of-month balances) and Canada's CPI. Transactions are read from YNAB and
 * summed here; none are stored or sent on.
 */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const { sessionToken, budgetId } = input;

  const client = await ynabClientFactory(sessionToken);
  const { ynab, accessToken } = client;

  const [transactions, rawAccounts, groups, cpi] = await Promise.all([
    planTransactions(client, budgetId),
    ynab.getAccounts(budgetId, accessToken),
    ynab.getCategoryGroups(budgetId, accessToken),
    getCpi(),
  ]);

  const accounts = toStatsAccounts(rawAccounts as (Account & LoanFields)[]);
  const categories = toStatsCategories(groups);
  const months = toStatsMonths(transactions, accounts, groups);

  return { body: { accounts, categories, months, cpi } };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
