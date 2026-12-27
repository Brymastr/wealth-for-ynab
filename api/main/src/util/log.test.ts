import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { logEvent, safeFields, scrub } from './log';

const SRC = join(__dirname, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.ts$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}

describe('no user data in logs', () => {
  it('only util/log.ts writes to the console', () => {
    const offenders = sourceFiles(SRC)
      .filter(path => relative(SRC, path) !== join('util', 'log.ts'))
      .filter(path => /\bconsole\.\w+\s*\(/.test(readFileSync(path, 'utf8')))
      .map(path => relative(SRC, path));
    expect(offenders).toEqual([]);
  });

  it('traces never name the user, their session or their plan', () => {
    // span attributes and names are set in util/telemetry; none may carry an identifier
    const telemetry = sourceFiles(join(SRC, 'util', 'telemetry'))
      .map(path => readFileSync(path, 'utf8'))
      .join('\n');
    // a route template's {placeholder} is fine: it names a path part, not its value
    expect(telemetry).not.toMatch(
      /enduser|user\.id|userId|HashKey|SessionToken|(?<!\{)sessionToken|(?<!\{)budgetId/,
    );
  });
});

describe('scrub', () => {
  it.each([
    [
      'upstream /v1/budgets/9f8c1a2e-1111-2222-3333-444455556666/transactions',
      'upstream /v1/budgets/{id}/transactions',
    ],
    ['GET /v1/accounts/12345678/activities?startTime=2026-01-01', 'GET /v1/accounts/{id}/activities'],
    ['session 3f9a0c' + 'b1'.repeat(29), 'session {redacted}'],
    ['from brycen@example.com', 'from {email}'],
    ['Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl', 'Bearer {redacted}'],
    ['ConditionalCheckFailedException', 'ConditionalCheckFailedException'],
  ])('%s', (input, expected) => {
    expect(scrub(input)).toBe(expected);
  });

  it('cuts long strings short', () => {
    expect(scrub('word '.repeat(100)).length).toBeLessThanOrEqual(120);
  });
});

describe('safeFields', () => {
  it('drops ids, secrets and money, and keeps counts and statuses', () => {
    expect(
      safeFields({
        userId: 'x',
        HashKey: 'x',
        sessionToken: 'x',
        AccessToken: 'x',
        budgetId: 'x',
        accountId: 'x',
        email: 'x',
        id: 'x',
        amount: 5,
        balance: 1200,
        status: 502,
        inputTokens: 1800,
        transactions: 1657,
        noTools: false,
        model: 'claude-sonnet-5-6',
      }),
    ).toEqual({
      status: 502,
      inputTokens: 1800,
      transactions: 1657,
      noTools: false,
      model: 'claude-sonnet-5-6',
    });
  });

  it('drops objects and errors', () => {
    expect(safeFields({ error: new Error('x') as unknown as string, steps: 3 })).toEqual({ steps: 3 });
  });
});

describe('logEvent', () => {
  it('writes one JSON line with only safe fields', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    logEvent('ask', { steps: 2, userId: 'u-1' });
    expect(log).toHaveBeenCalledWith('{"event":"ask","steps":2}');
    log.mockRestore();
  });

  it('writes errors to stderr', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    logEvent('unhandled-error', { name: 'TypeError', type: 'TypeError' }, 'error');
    expect(error).toHaveBeenCalledWith('{"event":"unhandled-error","type":"TypeError"}');
    error.mockRestore();
  });
});
