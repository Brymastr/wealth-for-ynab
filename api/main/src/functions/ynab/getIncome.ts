import { ynabClientFactory } from 'util/helpers';
import { toIncomeTransactions } from 'util/income';
import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';

/**
 * Every inflow into an on-budget account, excluding transfers.
 * The web app decides which payees are recurring income and how each deposit is classified.
 */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const { sessionToken, budgetId } = input;

  const { ynab, accessToken } = await ynabClientFactory(sessionToken);

  const [transactions, accounts] = await Promise.all([
    ynab.getTransactions(budgetId, accessToken),
    ynab.getAccounts(budgetId, accessToken),
  ]);

  const income = toIncomeTransactions(transactions, accounts);

  return { body: income };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
