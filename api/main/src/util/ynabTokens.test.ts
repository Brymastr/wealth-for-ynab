import { expirationSeconds, isTokenFresh, tokensFromResponse } from './ynabTokens';

const now = new Date('2026-12-26T16:12:00Z');
const nowSeconds = Math.floor(now.getTime() / 1000);

describe('expirationSeconds', () => {
  test('keeps seconds as they are', () => {
    expect(expirationSeconds(nowSeconds)).toBe(nowSeconds);
  });

  test('reads old millisecond values as milliseconds', () => {
    expect(expirationSeconds(now.getTime())).toBe(nowSeconds);
  });
});

describe('isTokenFresh', () => {
  test('a token signed in at 08:08 UTC is stale by 16:12 UTC (the Dec 26 outage)', () => {
    // Stored by the old sign-in code in milliseconds, two hours after 08:08.
    const storedMs = new Date('2026-12-26T10:08:49Z').getTime();
    expect(isTokenFresh(storedMs, now)).toBe(false);
  });

  test('a token with an hour left is fresh', () => {
    expect(isTokenFresh(nowSeconds + 3600, now)).toBe(true);
  });

  test('a token within five minutes of expiry is refreshed early', () => {
    expect(isTokenFresh(nowSeconds + 120, now)).toBe(false);
  });

  test('a missing expiration counts as stale', () => {
    expect(isTokenFresh(undefined as unknown as number, now)).toBe(false);
  });
});

describe('tokensFromResponse', () => {
  test('expires_in is seconds, so a two-hour token expires two hours from now', () => {
    const tokens = tokensFromResponse(
      { access_token: 'a', refresh_token: 'r', token_type: 'Bearer', expires_in: 7200 },
      now,
    );
    expect(tokens).toEqual({
      AccessToken: 'a',
      RefreshToken: 'r',
      TokenType: 'Bearer',
      Expiration: nowSeconds + 7200,
    });
    expect(isTokenFresh(tokens.Expiration, now)).toBe(true);
  });
});
