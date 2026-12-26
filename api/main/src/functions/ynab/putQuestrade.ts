import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import requireFeature from 'middleware/feature';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';
import { accounts, isRefreshToken, refresh } from 'util/questrade';
import { connections, questradeError, userFor } from 'util/questradeSession';

/**
 * Connects Questrade with a refresh token from its App Hub: trades it for tokens straight away (the pasted
 * one stops working), lists the accounts, and saves the tokens encrypted.
 */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const pasted = input.body?.refreshToken;
  if (!isRefreshToken(pasted)) throw { code: 400, message: "That doesn't look like a Questrade refresh token" };
  const userId = await userFor(input.sessionToken);
  try {
    const tokens = await refresh(pasted.trim());
    const found = await accounts(tokens);
    const connectedAt = Date.now();
    await connections.put(userId, { tokens, accounts: found, connectedAt });
    return { body: { connected: true, accounts: found, connectedAt } };
  } catch (error) {
    questradeError(error);
  }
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
