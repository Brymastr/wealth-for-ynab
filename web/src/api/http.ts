// A small fetch client for the app's API, in place of axios, one of the bigger libraries in the first download.
// It does only what the app needs: a base URL and headers, JSON in and out, query params, and an error that
// carries the response's status and body (error.response.status and error.response.data, as axios had them).

export type Params = Record<string, string | number | boolean | undefined>;

export interface RequestOptions {
  headers?: Record<string, string>;
  params?: Params;
}

export interface HttpResponse<T> {
  data: T;
  status: number;
}

/** A response with a status outside 200-299. Network failures throw fetch's own TypeError instead. */
export class HttpError extends Error {
  response: { status: number; data: unknown };

  constructor(status: number, data: unknown) {
    super(`Request failed with status code ${status}`);
    this.name = 'HttpError';
    this.response = { status, data };
  }
}

export function isHttpError(error: unknown): error is HttpError {
  return error instanceof HttpError;
}

function joinUrl(baseURL: string | undefined, url: string, params?: Params) {
  let full = url;
  if (baseURL && !/^https?:\/\//i.test(url))
    full = `${baseURL.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`;
  if (params) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params))
      if (value !== undefined) query.append(key, String(value));
    const text = query.toString();
    if (text) full += (full.includes('?') ? '&' : '?') + text;
  }
  return full;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return '';
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export interface HttpClient {
  get<T = unknown>(url: string, options?: RequestOptions): Promise<HttpResponse<T>>;
  delete<T = unknown>(url: string, options?: RequestOptions): Promise<HttpResponse<T>>;
  post<T = unknown>(url: string, body?: unknown, options?: RequestOptions): Promise<HttpResponse<T>>;
  put<T = unknown>(url: string, body?: unknown, options?: RequestOptions): Promise<HttpResponse<T>>;
}

export function createClient(
  config: { baseURL?: string; headers?: Record<string, string> } = {},
): HttpClient {
  async function request<T>(method: string, url: string, body: unknown, options: RequestOptions = {}) {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...config.headers,
      ...options.headers,
    };
    const init: RequestInit = { method, headers };
    if (body !== undefined && body !== null) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    const response = await fetch(joinUrl(config.baseURL, url, options.params), init);
    const data = await readBody(response);
    if (!response.ok) throw new HttpError(response.status, data);
    return { data: data as T, status: response.status };
  }

  return {
    get: <T>(url: string, options?: RequestOptions) => request<T>('GET', url, undefined, options),
    delete: <T>(url: string, options?: RequestOptions) => request<T>('DELETE', url, undefined, options),
    post: <T>(url: string, body?: unknown, options?: RequestOptions) =>
      request<T>('POST', url, body, options),
    put: <T>(url: string, body?: unknown, options?: RequestOptions) => request<T>('PUT', url, body, options),
  };
}

/** One-off requests with no base URL or default headers. */
export const http = createClient();
