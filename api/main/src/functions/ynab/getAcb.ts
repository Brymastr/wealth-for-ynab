import SessionDatastore from 'datastore/Session';
import AcbDatastore from 'datastore/Acb';
import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';

const sessions = new SessionDatastore();
const acb = new AcbDatastore();

/** The signed-in user's capital gains transactions, or an empty list when they haven't saved any. */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const user = await sessions.getUserBySession(input.sessionToken);
  if (!user?.HashKey) throw { code: 401, message: 'Invalid session token' };
  const data = await acb.get(user.HashKey);

  return { body: { transactions: data?.transactions ?? [], names: data?.names ?? {} } };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
