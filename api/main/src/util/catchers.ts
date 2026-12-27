import { createResponse } from './helpers';
import { recordError } from './telemetry/span';
import { redactPath } from './telemetry/redact';

interface HttpError {
  isAxiosError?: boolean;
  name?: string;
  message?: string;
  code?: unknown;
  response?: { status?: number };
  config?: { baseURL?: string; url?: string };
}

function isHttpStatus(code: unknown): code is number {
  return typeof code === 'number' && Number.isInteger(code) && code >= 400 && code <= 599;
}

/** The endpoint only: no query string (YNAB's token URLs carry secrets there) and no plan or account ids. */
function safePath(config: HttpError['config']) {
  return redactPath(`${config?.baseURL ?? ''}${config?.url ?? ''}`.replace(/^https?:\/\/[^/]+/, ''));
}

/**
 * Turns any thrown error into a response API Gateway accepts. Our own errors are `{ code, message }`. Anything
 * else (an axios error from YNAB, a DynamoDB error) used to pass its string `code` through as the status code,
 * which API Gateway rejects with a bare 502 and no log line.
 */
export function basicCatch(error: unknown) {
  const err = (error ?? {}) as HttpError;

  if (isHttpStatus(err.code)) {
    return createResponse(err.code, { message: err.message });
  }

  if (err.isAxiosError) {
    const status = err.response?.status;
    recordError('upstream-error', { status, path: safePath(err.config) });
    if (status === 401) {
      return createResponse(401, { message: 'Your YNAB sign-in has expired. Sign in again.' });
    }
    if (status === 429) {
      return createResponse(503, {
        message: 'YNAB is limiting requests right now. Try again in a few minutes.',
      });
    }
    return createResponse(502, { message: "Couldn't reach YNAB just now. Try again in a minute." });
  }

  // the error's type and a scrubbed message; util/log drops anything that looks like an id or token
  recordError('unhandled-error', { type: err.name, message: err.message });
  return createResponse(500, { message: 'Something went wrong.' });
}
