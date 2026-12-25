import SessionDatastore from 'datastore/Session';
import RoomSettingsDatastore from 'datastore/RoomSettings';
import { isBudgetId, parseRoomSettings } from 'util/roomSettings';
import { basicCatch } from 'util/catchers';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';

const sessions = new SessionDatastore();
const roomSettings = new RoomSettingsDatastore();

/** Saves the signed-in user's contribution room settings for one plan, replacing what was there. */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const { sessionToken, budgetId, body } = input;
  if (!isBudgetId(budgetId)) throw { code: 400, message: 'Unknown plan' };

  const settings = parseRoomSettings(body);
  const user = await sessions.getUserBySession(sessionToken);
  if (!user?.HashKey) throw { code: 401, message: 'Invalid session token' };
  const saved = await roomSettings.put(user.HashKey, budgetId, settings);

  return { body: { settings: saved } };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
