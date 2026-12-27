import { planTransactions, ynabClientFactory } from 'util/helpers';
import { historyStart, toCashFlow } from 'util/cashFlow';
import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';

/**
 * For the cash flow forecast: the last two years of money moving in and out of the on-budget accounts, and what
 * those accounts hold today. Nothing is stored beyond the in-memory transaction cache (util/transactionCache). The web app builds the forecast from this.
 */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const { sessionToken, budgetId } = input;

  const client = await ynabClientFactory(sessionToken);
  const { ynab, accessToken } = client;

  // The whole history comes from the shared cache; toCashFlow keeps only what's on or after `since`.
  const since = historyStart();
  const [transactions, accounts] = await Promise.all([
    planTransactions(client, budgetId),
    ynab.getAccounts(budgetId, accessToken),
  ]);

  return { body: toCashFlow(transactions, accounts, since) };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
