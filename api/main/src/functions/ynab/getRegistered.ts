import { ynabClientFactory } from 'util/helpers';
import { pickAccountIds, toRegisteredAccounts, toRegisteredTransactions } from 'util/registered';
import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';

/**
 * For the contribution room page: every account in the budget, and the transactions of the accounts named in
 * `?accountIds=a,b` (the ones the user treats as TFSA, RRSP or FHSA). With no ids, only the accounts.
 * The web app decides which movements are contributions and works out the room.
 */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const { sessionToken, budgetId, query } = input;

  const { ynab, accessToken } = await ynabClientFactory(sessionToken);

  const accounts = toRegisteredAccounts(await ynab.getAccounts(budgetId, accessToken));
  const accountIds = pickAccountIds(query.accountIds, accounts);

  const perAccount = await Promise.all(
    accountIds.map(accountId => ynab.getTransactionsByAccount(budgetId, accountId, accessToken)),
  );
  const transactions = toRegisteredTransactions(perAccount.flat());

  return { body: { accounts, accountIds, transactions } };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
