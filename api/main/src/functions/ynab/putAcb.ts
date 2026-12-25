import SessionDatastore from 'datastore/Session';
import AcbDatastore from 'datastore/Acb';
import { parseAcbData } from 'util/acb';
import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';

const sessions = new SessionDatastore();
const acb = new AcbDatastore();

/** Saves the signed-in user's capital gains transactions, replacing what was there. */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const data = parseAcbData(input.body);
  const user = await sessions.getUserBySession(input.sessionToken);
  if (!user?.HashKey) throw { code: 401, message: 'Invalid session token' };
  const saved = await acb.put(user.HashKey, data);

  return { body: { transactions: saved.transactions, names: saved.names ?? {} } };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
