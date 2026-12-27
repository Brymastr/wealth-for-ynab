import { planTransactions, ynabClientFactory } from 'util/helpers';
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

  const client = await ynabClientFactory(sessionToken);
  const { ynab, accessToken } = client;

  const accounts = toRegisteredAccounts(await ynab.getAccounts(budgetId, accessToken));
  const accountIds = pickAccountIds(query.accountIds, accounts);

  // The plan's whole history comes from the cache the other pages share, so this is one small delta request
  // rather than one full download per account.
  const chosen = new Set(accountIds);
  const planHistory = accountIds.length ? await planTransactions(client, budgetId) : [];
  const transactions = toRegisteredTransactions(planHistory.filter(t => chosen.has(t.account_id)));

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
