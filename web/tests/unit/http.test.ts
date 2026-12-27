import { createClient, HttpError, isHttpError } from '@/api/http';

function reply(body: unknown, status = 200) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

describe('createClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('joins the base URL, adds params and headers, and parses JSON', async () => {
    const fetch = vi.fn().mockResolvedValue(reply({ ok: 1 }));
    vi.stubGlobal('fetch', fetch);

    const client = createClient({
      baseURL: 'https://api.example.com/v1/',
      headers: { 'wealth-session-token': 't' },
    });
    const response = await client.get<{ ok: number }>('/things', {
      params: { a: 1, b: 'x y', skip: undefined },
    });

    expect(response.data).toEqual({ ok: 1 });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://api.example.com/v1/things?a=1&b=x+y');
    expect(init.headers['wealth-session-token']).toBe('t');
    expect(init.body).toBeUndefined();
  });

  test('sends a JSON body on put and post, and none for a null body', async () => {
    const fetch = vi.fn().mockImplementation(() => Promise.resolve(reply({})));
    vi.stubGlobal('fetch', fetch);
    const client = createClient({ baseURL: '/api' });

    await client.put('/s', { x: 1 });
    await client.post('/verify', null, { headers: { h: '1' } });

    expect(fetch.mock.calls[0][0]).toBe('/api/s');
    expect(fetch.mock.calls[0][1].body).toBe('{"x":1}');
    expect(fetch.mock.calls[0][1].headers['Content-Type']).toBe('application/json');
    expect(fetch.mock.calls[1][1].body).toBeUndefined();
    expect(fetch.mock.calls[1][1].headers.h).toBe('1');
  });

  test('an empty body reads as an empty string', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    expect((await createClient().delete('/x')).data).toBe('');
  });

  test('a status outside 200-299 throws with the status and body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply({ message: 'taken' }, 409)));

    const error = await createClient()
      .get('/x')
      .catch((e: unknown) => e);

    expect(isHttpError(error)).toBe(true);
    expect((error as HttpError).response).toEqual({ status: 409, data: { message: 'taken' } });
    expect(isHttpError(new Error('no'))).toBe(false);
  });
});
