import SessionDatastore from 'datastore/Session';
import QuestradeConnectionDatastore, { QuestradeConnection } from 'datastore/QuestradeConnection';
import { QuestradeAuthError, refresh } from './questrade';
import { recordError } from './telemetry/span';

const sessions = new SessionDatastore();
export const connections = new QuestradeConnectionDatastore();

export async function userFor(sessionToken: string): Promise<string> {
  const user = await sessions.getUserBySession(sessionToken);
  if (!user?.HashKey) throw { code: 401, message: 'Invalid session token' };
  return user.HashKey;
}

/** Errors from Questrade as API responses: a refused token means the user has to connect again. */
export function questradeError(error: unknown): never {
  if (error instanceof QuestradeAuthError) {
    throw {
      code: 409,
      message: 'Questrade refused the token. Make a new one in its App Hub and connect again.',
    };
  }
  if (typeof error === 'object' && error !== null && 'code' in error) throw error;
  // never the error itself: an HTTP error carries the request, with the user's Questrade token in its headers
  recordError('questrade-error', {
    type: (error as Error)?.name,
    status: (error as { response?: { status?: number } })?.response?.status,
  });
  throw { code: 502, message: "Questrade didn't answer. Try again in a minute." };
}

/**
 * The user's connection with a usable access token, refreshing it (and saving the new refresh token, since
 * the old one stops working) when it has run out.
 */
export async function liveConnection(userId: string): Promise<QuestradeConnection> {
  const connection = await connections.get(userId);
  if (!connection) throw { code: 404, message: 'Questrade is not connected' };
  if (connection.tokens.expiresAt - Date.now() > 60_000) return connection;
  try {
    const tokens = await refresh(connection.tokens.refreshToken);
    const next = { ...connection, tokens };
    await connections.put(userId, next);
    return next;
  } catch (error) {
    questradeError(error);
  }
}
