/**
 * Read-only access to a user's Questrade accounts, for importing trades into the capital gains page.
 *
 * Questrade personal apps have no OAuth redirect: the user makes a refresh token in Questrade's App Hub and
 * pastes it in. Each refresh returns a new refresh token (the old one stops working), an access token good for
 * about 30 minutes, and the API server to call. Activities come at most 31 days per request.
 */
const AUTH_URL = 'https://login.questrade.com/oauth2/token';
const TIMEOUT = 8000;

/** An abort signal that fires after `ms` (AbortSignal.timeout isn't in this project's TypeScript types). */
export function timeoutSignal(ms: number) {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms).unref?.();
  return controller.signal;
}

export interface QuestradeTokens {
  refreshToken: string;
  accessToken: string;
  apiServer: string;
  /** Milliseconds since 1970. */
  expiresAt: number;
}

export interface QuestradeAccount {
  number: string;
  type: string;
  /** Cash and margin accounts are taxable; TFSA, RRSP, FHSA, RESP and the like aren't. */
  taxable: boolean;
}

export interface QuestradeActivity {
  account: string;
  tradeDate: string;
  settlementDate: string | null;
  type: string;
  action: string;
  symbol: string;
  description: string;
  quantity: number;
  price: number;
  grossAmount: number;
  commission: number;
  netAmount: number;
  currency: string;
}

export class QuestradeAuthError extends Error {}

const TAXABLE = /^(cash|margin)$/i;

export async function refresh(refreshToken: string): Promise<QuestradeTokens> {
  const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken });
  const response = await fetch(AUTH_URL, { method: 'POST', body, signal: timeoutSignal(TIMEOUT) });
  // never log the request or a successful body: both carry tokens
  if (response.status === 400 || response.status === 401) throw new QuestradeAuthError('Questrade refused the token');
  if (!response.ok) throw new Error(`Questrade token refresh failed: ${response.status}`);
  const json = (await response.json()) as Record<string, unknown>;
  if (typeof json.access_token !== 'string' || typeof json.api_server !== 'string') {
    throw new Error('Questrade token response was missing fields');
  }
  const server = new URL(json.api_server);
  if (server.protocol !== 'https:' || !server.hostname.endsWith('.questrade.com')) {
    throw new Error('Questrade named an unexpected API server');
  }
  return {
    refreshToken: typeof json.refresh_token === 'string' ? json.refresh_token : refreshToken,
    accessToken: json.access_token,
    apiServer: server.origin + '/',
    expiresAt: Date.now() + Number(json.expires_in ?? 1800) * 1000,
  };
}

async function get<T>(tokens: QuestradeTokens, path: string): Promise<T> {
  const response = await fetch(new URL(path, tokens.apiServer).toString(), {
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
    signal: timeoutSignal(TIMEOUT),
  });
  if (response.status === 401) throw new QuestradeAuthError('Questrade refused the access token');
  if (!response.ok) throw new Error(`Questrade ${path.split('?')[0]} failed: ${response.status}`);
  return (await response.json()) as T;
}

export async function accounts(tokens: QuestradeTokens): Promise<QuestradeAccount[]> {
  const result = await get<{ accounts?: { number: string; type: string }[] }>(tokens, 'v1/accounts');
  return (result.accounts ?? []).map(account => ({
    number: String(account.number),
    type: String(account.type),
    taxable: TAXABLE.test(String(account.type)),
  }));
}

const DAY = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Splits start..end (YYYY-MM-DD, both included) into windows of at most 31 days. */
export function windows(start: string, end: string): [string, string][] {
  const result: [string, string][] = [];
  let from = Date.parse(`${start}T00:00:00Z`);
  const last = Date.parse(`${end}T00:00:00Z`);
  while (from <= last) {
    const to = Math.min(from + 30 * DAY, last);
    result.push([iso(from), iso(to)]);
    from = to + DAY;
  }
  return result;
}

const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const str = (value: unknown) => (typeof value === 'string' ? value : '');

export function normalize(account: string, raw: Record<string, unknown>): QuestradeActivity {
  return {
    account,
    tradeDate: str(raw.tradeDate).slice(0, 10),
    settlementDate: str(raw.settlementDate).slice(0, 10) || null,
    type: str(raw.type),
    action: str(raw.action),
    symbol: str(raw.symbol),
    description: str(raw.description).slice(0, 200),
    quantity: num(raw.quantity),
    price: num(raw.price),
    grossAmount: num(raw.grossAmount),
    commission: num(raw.commission),
    netAmount: num(raw.netAmount),
    currency: str(raw.currency),
  };
}

/**
 * Activities with a symbol (trades, transfers, corporate actions) in one account between two dates. Dates are
 * Eastern time days, as Questrade keeps them. Windows are fetched a few at a time.
 */
export async function activities(tokens: QuestradeTokens, account: string, start: string, end: string) {
  const all: QuestradeActivity[] = [];
  const parts = windows(start, end);
  for (let i = 0; i < parts.length; i += 4) {
    const batch = await Promise.all(
      parts.slice(i, i + 4).map(([from, to]) =>
        get<{ activities?: Record<string, unknown>[] }>(
          tokens,
          `v1/accounts/${encodeURIComponent(account)}/activities?startTime=${from}T00:00:00-05:00&endTime=${to}T23:59:59-05:00`,
        ),
      ),
    );
    for (const result of batch)
      for (const raw of result.activities ?? []) {
        const activity = normalize(account, raw);
        if (activity.symbol && activity.quantity !== 0) all.push(activity);
      }
  }
  return all;
}

/** A refresh token as pasted from Questrade's App Hub: letters, digits, - and _. */
export function isRefreshToken(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{10,200}$/.test(value.trim());
}
