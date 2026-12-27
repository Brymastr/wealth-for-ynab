import { APIGatewayProxyHandler } from 'aws-lambda';
import { createResponse } from 'util/helpers';
import SessionDatastore from 'datastore/Session';

// The token comes in a header, never the path: paths end up in access logs and traces, headers don't.
export const handler: APIGatewayProxyHandler = async ({ headers }) => {
  const token = headers?.['wealth-session-token'] ?? headers?.['Wealth-Session-Token'];
  if (!token) return createResponse(200, { valid: false });
  const sessionDatastore = new SessionDatastore();
  const valid = await sessionDatastore.verify(token);
  return createResponse(200, { valid });
};
