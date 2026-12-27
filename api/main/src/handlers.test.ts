import type { APIGatewayProxyEvent, Context } from 'aws-lambda';
import { handler, routes } from './router';

// Requests through the one API handler (src/router.ts) that each route must answer on its own, without YNAB,
// Questrade, the Bank of Canada or AWS: no network call is allowed here.

const context = { awsRequestId: 'test' } as Context;

function request(key: string, extra: Partial<APIGatewayProxyEvent> = {}): APIGatewayProxyEvent {
  const [httpMethod, resource] = key.split(' ');
  return {
    httpMethod,
    resource,
    path: resource.replace(/\{[^}]+\}/g, 'x'),
    headers: {},
    pathParameters: null,
    queryStringParameters: null,
    body: null,
    ...extra,
  } as unknown as APIGatewayProxyEvent;
}

// handlers that don't use the session middleware
const PUBLIC = new Set(['GET /auth/logout', 'POST /auth/verify', 'GET /auth/ynab/login', 'GET /auth/ynab/token', 'GET /fx/usdcad']);

beforeEach(() => {
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('no network in tests'));
});

afterEach(() => jest.restoreAllMocks());

describe('signed-in routes', () => {
  const signedIn = Object.keys(routes).filter(key => !PUBLIC.has(key));

  it('covers every route but the public ones', () => {
    expect(signedIn.length).toBe(Object.keys(routes).length - PUBLIC.size);
  });

  it.each(signedIn)('%s answers 401 without a session token', async key => {
    const response = await handler(request(key), context);
    expect(response.statusCode).toBe(401);
    expect(JSON.parse(response.body)).toEqual({ message: 'Missing session token' });
    expect(response.headers?.['Access-Control-Allow-Origin']).toBe('*');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('public routes', () => {
  it('GET /auth/logout answers 200', async () => {
    const response = await handler(request('GET /auth/logout'), context);
    expect(response.statusCode).toBe(200);
  });

  it('POST /auth/verify says a request without a token is not valid', async () => {
    const response = await handler(request('POST /auth/verify'), context);
    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body)).toEqual({ valid: false });
  });

  it('GET /fx/usdcad turns away bad dates before calling the Bank of Canada', async () => {
    const response = await handler(
      request('GET /fx/usdcad', { queryStringParameters: { start: '2026-02-01', end: '2026-01-01' } }),
      context,
    );
    expect(response.statusCode).toBe(400);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('GET /fx/usdcad returns the Bank of Canada rates', async () => {
    jest.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ observations: [{ d: '2026-01-02', FXUSDCAD: { v: '1.3712' } }] }),
    } as Response);
    const response = await handler(
      request('GET /fx/usdcad', { queryStringParameters: { start: '2026-01-01', end: '2026-01-05' } }),
      context,
    );
    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body)).toEqual({ rates: { '2026-01-02': 1.3712 } });
  });
});

describe('switched-off features', () => {
  const saved = process.env.FeatureQuestrade;
  afterEach(() => {
    if (saved === undefined) delete process.env.FeatureQuestrade;
    else process.env.FeatureQuestrade = saved;
  });

  it.each(['GET /ynab/questrade', 'PUT /ynab/questrade', 'DELETE /ynab/questrade', 'GET /ynab/questrade/activities'])(
    '%s answers 404 when Questrade is off, before reading a session',
    async key => {
      process.env.FeatureQuestrade = 'off';
      const response = await handler(request(key, { headers: { 'wealth-session-token': 'abc' } }), context);
      expect(response.statusCode).toBe(404);
    },
  );
});
