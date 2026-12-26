import { getUnixTime } from 'date-fns';
import { TokenResponse } from './OAuth2Client';
import { Tokens } from 'datastore/Ynab';

/** Refresh this many seconds before YNAB's two-hour token actually runs out. */
export const REFRESH_MARGIN_SECONDS = 300;

/**
 * Token expirations are stored in Unix seconds. Sign-ins before this fix stored milliseconds, so a value too large
 * to be seconds is read as milliseconds.
 */
export function expirationSeconds(expiration: number): number {
  if (!Number.isFinite(expiration)) return 0;
  return expiration > 1e11 ? Math.floor(expiration / 1000) : expiration;
}

export function isTokenFresh(expiration: number, now: Date = new Date()): boolean {
  return getUnixTime(now) < expirationSeconds(expiration) - REFRESH_MARGIN_SECONDS;
}

/** YNAB's `expires_in` is in seconds. */
export function tokensFromResponse(response: TokenResponse, now: Date = new Date()): Tokens {
  return {
    AccessToken: response.access_token,
    RefreshToken: response.refresh_token,
    TokenType: response.token_type,
    Expiration: getUnixTime(now) + response.expires_in,
  };
}
