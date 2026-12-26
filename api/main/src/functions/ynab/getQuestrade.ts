import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import requireFeature from 'middleware/feature';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';
import { connections, userFor } from 'util/questradeSession';

/** Whether the user has connected Questrade, and which accounts it found. Never returns tokens. */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const userId = await userFor(input.sessionToken);
  const connection = await connections.get(userId);
  return {
    body: connection
      ? { connected: true, accounts: connection.accounts, connectedAt: connection.connectedAt }
      : { connected: false, accounts: [] },
  };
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
