import { basicCatch } from './catchers';

describe('basicCatch', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  test('our own errors keep their status', () => {
    const res = basicCatch({ code: 401, message: 'Invalid session token' });
    expect(res.statusCode).toBe(401);
    expect(JSON.parse(res.body)).toEqual({ message: 'Invalid session token' });
  });

  test('a YNAB 401 becomes a 401 with a numeric status, not a string code', () => {
    const axiosError = {
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      message: 'Request failed with status code 401',
      response: { status: 401 },
      config: { baseURL: 'https://api.youneedabudget.com/v1', url: '/budgets' },
    };
    const res = basicCatch(axiosError);
    expect(res.statusCode).toBe(401);
  });

  test('logs no query string, since token URLs carry secrets there', () => {
    const spy = console.error as jest.Mock;
    basicCatch({
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      response: { status: 400 },
      config: {
        baseURL: 'https://app.youneedabudget.com',
        url: '/oauth/token?client_secret=s&refresh_token=t',
      },
    });
    const logged = spy.mock.calls.map(c => c.join(' ')).join('\n');
    expect(logged).not.toContain('client_secret');
    expect(logged).not.toContain('refresh_token=');
  });

  test('other errors become a 500 instead of a malformed response', () => {
    const res = basicCatch(new Error('Pass options.removeUndefinedValues=true'));
    expect(res.statusCode).toBe(500);
  });
});
