import SessionDatastore from 'datastore/Session';
import { markUser } from 'util/telemetry/span';
import { RequestObjectProperty, Result as ApiGatewayParsedResult } from './apiGateway';

export interface Result {
  sessionToken: string;
  body: Record<string, string | number | boolean> | null;
  pathParameters: RequestObjectProperty;
  queryStringParameters: RequestObjectProperty;
}

function getTokenHeader(headers: RequestObjectProperty) {
  return headers['wealth-session-token'] ?? headers['Wealth-Session-Token'];
}

export default async function sessionMiddleware(input: ApiGatewayParsedResult): Promise<Result> {
  const { body, headers, pathParameters, queryStringParameters } = input;

  const sessionToken = getTokenHeader(headers);
  if (!sessionToken) throw { code: 401, message: 'Missing session token' };

  const sessionDatastore = new SessionDatastore();
  const userId = await sessionDatastore.verifiedUserId(sessionToken);
  if (!userId) throw { code: 401, message: 'Invalid session token' };
  markUser(userId);

  return { sessionToken, pathParameters, queryStringParameters, body };
}
