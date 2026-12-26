import { createResponse } from './helpers';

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

/** Host and path only: YNAB's token URLs carry the client secret and tokens in the query string. */
function safePath(config: HttpError['config']) {
  const url = `${config?.baseURL ?? ''}${config?.url ?? ''}`;
  return url.split('?')[0];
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
    console.error(JSON.stringify({ event: 'upstream-error', status, path: safePath(err.config) }));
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

  console.error(JSON.stringify({ event: 'unhandled-error', name: err.name, message: err.message }));
  return createResponse(500, { message: 'Something went wrong.' });
}
