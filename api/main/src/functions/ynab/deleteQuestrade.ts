import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import requireFeature from 'middleware/feature';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';
import { connections, userFor } from 'util/questradeSession';

/** Forgets the user's Questrade tokens. Trades already imported stay. */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const userId = await userFor(input.sessionToken);
  await connections.delete(userId);
  return { body: { connected: false, accounts: [] } };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(requireFeature('Questrade'))
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
