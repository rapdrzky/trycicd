import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from './api.js';

const respond = (body, status = 200, headers = { 'content-type': 'application/json' }) =>
  new Response(body, { status, headers });

describe('api client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends JSON body and parses the created todo', async () => {
    const fetchMock = vi.fn(async () => respond(JSON.stringify({ id: 1, title: 'x', done: false }), 201));
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.create('x')).resolves.toEqual({ id: 1, title: 'x', done: false });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/todos');
    expect(init.method).toBe('POST');
    expect(init.headers['content-type']).toBe('application/json');
  });

  it('returns null for 204 responses', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
    await expect(api.remove(5)).resolves.toBeNull();
  });

  it('throws ApiError with the server message and status', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respond(JSON.stringify({ error: 'title must not be empty' }), 400)));

    await expect(api.create('')).rejects.toMatchObject({ name: 'ApiError', status: 400, message: 'title must not be empty' });
    await expect(api.create('')).rejects.toBeInstanceOf(ApiError);
  });

  it('falls back to the HTTP status when the error body is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respond('<html>oops</html>', 502, { 'content-type': 'text/html' })));

    await expect(api.health()).rejects.toMatchObject({ status: 502, message: 'HTTP 502' });
  });

  it('falls back to the HTTP status when the JSON error body has no error field', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respond(JSON.stringify({ message: 'nope' }), 500)));

    await expect(api.list()).rejects.toMatchObject({ status: 500, message: 'HTTP 500' });
  });

  it('keeps an empty JSON body as null without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respond('', 200)));

    await expect(api.list()).resolves.toBeNull();
  });
});
