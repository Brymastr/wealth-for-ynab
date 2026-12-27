import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import requireFeature from 'middleware/feature';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';
import { isIsoDate } from 'util/acb';
import { activities } from 'util/questrade';
import { liveConnection, questradeError, userFor } from 'util/questradeSession';

const MAX_DAYS = 186;

/**
 * Trades, transfers and other activities with a symbol in one connected account between two dates (at most
 * about six months per call, so a call stays well inside API Gateway's time limit). Nothing is stored.
 */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const { account, start, end } = input.query;
  if (!isIsoDate(start) || !isIsoDate(end) || start > end) {
    throw { code: 400, message: 'start and end must be YYYY-MM-DD, start first' };
  }
  if ((Date.parse(end) - Date.parse(start)) / 86_400_000 > MAX_DAYS) {
    throw { code: 400, message: `At most ${MAX_DAYS} days at a time` };
  }
  const userId = await userFor(input.sessionToken);
  const connection = await liveConnection(userId);
  if (!connection.accounts.some(known => known.number === account)) {
    throw { code: 400, message: 'Unknown Questrade account' };
  }
  try {
    return { body: { activities: await activities(connection.tokens, account as string, start, end) } };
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
