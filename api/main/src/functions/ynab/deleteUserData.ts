import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import sessionMiddleware, { Result as SessionResult } from 'middleware/sessionToken';
import respond, { ApiResponse } from 'middleware/respond';
import SessionDatastore from 'datastore/Session';
import UserDataDatastore from 'datastore/UserData';
import { transactionCache } from 'util/helpers';

const sessions = new SessionDatastore();
const userData = new UserDataDatastore();

/**
 * Deletes everything stored about the signed-in user (see datastore/UserData), their session and YNAB tokens
 * included, so they're signed out and the app can no longer read their YNAB data. Not behind a feature switch:
 * it has to work in every environment, whatever else is on.
 */
async function main(input: SessionResult): Promise<ApiResponse> {
  const user = await sessions.getUserBySession(input.sessionToken);
  if (!user?.HashKey) throw { code: 401, message: 'Invalid session token' };
  // Nothing is logged: a log line about a deleted user would itself be data to delete.
  await userData.deleteAll(user.HashKey);
  // Other Lambda instances drop their copy within 15 minutes, and can't refresh it: the YNAB tokens are gone.
  transactionCache.forgetUser(user.HashKey);
  return { body: { deleted: true } };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(sessionMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
