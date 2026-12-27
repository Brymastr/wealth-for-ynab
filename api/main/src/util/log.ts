/**
 * The only way the API writes to its logs, and it writes very little: details about a request go on its trace span
 * (util/telemetry/span), and only errors get a log line, through recordError there. Nothing here may tie a line to
 * a user: no user ids or hashes of them, no session or OAuth tokens, no YNAB plan, account or payee ids, no emails,
 * amounts or names. Then the Users table is the only place user data lives, and deleting a user's records there
 * deletes everything. (Spans may carry a one-way hash of the user's id for counting distinct users; see span.ts.)
 *
 * A log line is an event name and a few counts, statuses and enums:
 * - only numbers, booleans and short strings are kept; objects, arrays and errors are dropped
 * - a text value under a key that names an identifier or secret is dropped, and so is a number under a key that
 *   names money or an id
 * - strings lose anything that looks like an id, token, email or URL query, and are cut short
 *
 * util/log.test.ts keeps every other `console` call out of src, so new code can't log around this.
 */

type Field = string | number | boolean | null | undefined;
export type LogFields = Record<string, Field>;

// a text value under a key like these is dropped: it could be an id, a token or someone's details
const BLOCKED_TEXT_KEY =
  /(user|hash|token|session|secret|password|auth|cookie|email|name|budget|plan|account|payee|transaction|memo|amount|balance|key|^id$|Id$|_id$)/i;
// a number under a key like these is dropped: money, or a numeric id (counts like inputTokens or transactions stay)
const BLOCKED_NUMBER_KEY = /(user|hash|amount|balance|worth|income|^id$|Id$|_id$)/i;
const MAX_STRING = 120;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const EMAIL = /[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g;
const QUERY = /\?[^\s"']*/g;
// long runs of letters, digits and token punctuation with a digit in them: session tokens (64 hex), JWTs, OAuth tokens, KMS ciphertext
const TOKEN_LIKE = /(?=[A-Za-z0-9_\-+/=.]*\d)[A-Za-z0-9_\-+/=.]{20,}/g;
// a path segment with a digit in it, like an id in /budgets/<id>/transactions
const ID_SEGMENT = /\/(?=[^/\s]*\d)[^/\s?#]{4,}/g;

/** A string with nothing in it that could point to a user. */
export function scrub(value: string): string {
  return value
    .replace(UUID, '{id}')
    .replace(EMAIL, '{email}')
    .replace(QUERY, '')
    .replace(ID_SEGMENT, '/{id}')
    .replace(TOKEN_LIKE, '{redacted}')
    .slice(0, MAX_STRING);
}

/** The fields that are safe to log, as logEvent keeps them. */
export function safeFields(fields: LogFields = {}): Record<string, string | number | boolean | null> {
  const kept: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === 'boolean' || value === null) kept[key] = value;
    else if (typeof value === 'number' && !BLOCKED_NUMBER_KEY.test(key)) kept[key] = value;
    else if (typeof value === 'string' && !BLOCKED_TEXT_KEY.test(key)) kept[key] = scrub(value);
  }
  return kept;
}

/** Writes one JSON log line: an event name and fields that are safe to keep (see safeFields). */
export function logEvent(event: string, fields?: LogFields, level: 'info' | 'error' = 'info') {
  const line = JSON.stringify({ event: scrub(event), ...safeFields(fields) });
  if (level === 'error') console.error(line);
  else console.log(line);
}

export const logError = (event: string, fields?: LogFields) => logEvent(event, fields, 'error');
