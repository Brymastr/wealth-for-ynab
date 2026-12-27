import { readFileSync } from 'fs';
import { join } from 'path';
import type { APIGatewayProxyEvent, Context } from 'aws-lambda';
import { handler, routeKey, routes } from './router';

/** "METHOD /path" for each event of ApiFunction in template.yml. */
function templateRoutes(): string[] {
  const template = readFileSync(join(__dirname, '../../../template.yml'), 'utf8');
  const start = template.indexOf('\n  ApiFunction:\n');
  expect(start).toBeGreaterThan(-1);
  const rest = template.slice(start + 1);
  const end = rest.search(/\n  \S/);
  const block = end === -1 ? rest : rest.slice(0, end);
  const found: string[] = [];
  const pattern = /Path: (\S+)\n\s+Method: (\S+)/g;
  for (let match = pattern.exec(block); match; match = pattern.exec(block)) {
    found.push(`${match[2].toUpperCase()} ${match[1]}`);
  }
  return found;
}

function event(httpMethod: string, resource: string): APIGatewayProxyEvent {
  return { httpMethod, resource, path: resource, headers: {}, body: null } as unknown as APIGatewayProxyEvent;
}

const context = { awsRequestId: 'test' } as Context;

describe('router', () => {
  it('has a handler for every route of ApiFunction in template.yml, and no others', () => {
    const fromTemplate = templateRoutes();
    expect(fromTemplate.length).toBeGreaterThan(0);
    expect(new Set(fromTemplate).size).toBe(fromTemplate.length);
    expect(Object.keys(routes).sort()).toEqual([...fromTemplate].sort());
  });

  it('gives each route a loaded handler with its own name', () => {
    const names = Object.values(routes).map(route => route.name);
    expect(new Set(names).size).toBe(names.length);
    for (const route of Object.values(routes)) expect(typeof route.handler).toBe('function');
  });

  it('keys a request by method and route template, never the real path', () => {
    const request = { ...event('GET', '/ynab/budgets/{budget_id}/income'), path: '/ynab/budgets/abc-123/income' };
    expect(routeKey(request)).toBe('GET /ynab/budgets/{budget_id}/income');
    expect(routeKey(undefined)).toBe(' ');
  });

  it('answers 404 for a route it does not serve', async () => {
    const response = await handler(event('GET', '/nope'), context);
    expect(response.statusCode).toBe(404);
    expect(JSON.parse(response.body)).toEqual({ message: 'Not found' });
  });

  it('answers 404 when the method does not match', async () => {
    const response = await handler(event('POST', '/ynab/budgets'), context);
    expect(response.statusCode).toBe(404);
  });

  it('passes the event and context to the matching handler and returns its response', async () => {
    const key = 'GET /fx/usdcad';
    const original = routes[key];
    const fake = jest.fn().mockResolvedValue({ statusCode: 200, body: '{"ok":true}' });
    routes[key] = { name: original.name, handler: fake };
    try {
      const request = event('GET', '/fx/usdcad');
      const response = await handler(request, context);
      expect(fake).toHaveBeenCalledWith(request, context, expect.any(Function));
      expect(response).toEqual({ statusCode: 200, body: '{"ok":true}' });
    } finally {
      routes[key] = original;
    }
  });

  it('answers through the real handlers for requests without a session', async () => {
    // no session token: the session middleware turns these away before calling YNAB or AWS
    const response = await handler(event('GET', '/ynab/budgets'), context);
    expect(response.statusCode).toBeGreaterThanOrEqual(400);
    expect(response.statusCode).toBeLessThan(500);
  });
});
