import { createHash } from 'crypto';
import { trace } from '@opentelemetry/api';
import { LogFields, logError, safeFields } from 'util/log';

/**
 * Details about a request go on its trace span, not in log lines. Lambda samples which requests are traced, and
 * spans reach CloudWatch's aws/spans log group (Transaction Search), kept 30 days, where the dashboard reads them.
 *
 * Attributes go through the same filter as logs (util/log safeFields), under an `app.` prefix: counts, statuses and
 * short scrubbed strings, never ids, tokens, emails or amounts. The one thing about the user is a one-way hash of
 * their id, so the dashboard can count distinct users without anyone being able to tell who they are.
 */

export const USER_HASH_ATTRIBUTE = 'app.user_hash';

/** A one-way hash of the user's internal id (itself a random id, not their YNAB id). */
export function hashUserId(id: string): string {
  return createHash('sha256').update(`wealth-for-ynab:${id}`).digest('hex').slice(0, 16);
}

/** Adds safe details to the current request's span. Does nothing when the request isn't traced. */
export function annotate(fields: LogFields) {
  const span = trace.getActiveSpan();
  if (!span) return;
  for (const [key, value] of Object.entries(safeFields(fields))) {
    if (value !== null) span.setAttribute(`app.${key}`, value);
  }
}

/** Marks the current request's span with the hashed user, for counting distinct users. */
export function markUser(id: string | undefined) {
  if (!id) return;
  trace.getActiveSpan()?.setAttribute(USER_HASH_ATTRIBUTE, hashUserId(id));
}

/**
 * A failure: its details go on the span, and one short error line goes to the logs as well, since a request Lambda
 * didn't sample has no span. Errors are the only thing the API logs.
 */
export function recordError(event: string, fields: LogFields = {}) {
  annotate({ error: event, ...fields });
  logError(event, fields);
}
