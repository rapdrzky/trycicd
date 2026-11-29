import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function jsonResponse(body, status = 200) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function mountDom() {
  document.body.innerHTML = `
    <span id="health" data-state="unknown">health: ?</span>
    <form id="new-todo"><input id="title" name="title" /><button type="submit">Tambah</button></form>
    <p id="error" hidden></p>
    <ul id="list"></ul>
    <p id="empty">Belum ada todo.</p>
  `;
}

describe('todo UI', () => {
  beforeEach(() => {
    mountDom();
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders fetched todos, open items first', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse([{ id: 1, title: 'done one', done: true }, { id: 2, title: 'open two', done: false }])),
    );

    await import('./main.js');

    await vi.waitFor(() => expect(document.querySelectorAll('#list .item')).toHaveLength(2));
    const titles = [...document.querySelectorAll('#list label')].map((el) => el.textContent);
    expect(titles).toEqual(['open two', 'done one']);
    expect(document.getElementById('empty').hidden).toBe(true);
    expect(document.getElementById('health').textContent).toContain('1/2 selesai');
  });

  it('submitting a valid title posts it and clears the input', async () => {
    const fetchMock = vi.fn(async (url, init) => {
      if (!init?.method) return jsonResponse([]);
      return jsonResponse({ id: 7, title: 'beli kopi', done: false }, 201);
    });
    vi.stubGlobal('fetch', fetchMock);

    await import('./main.js');
    await vi.waitFor(() => expect(document.getElementById('empty').hidden).toBe(false));

    const input = document.getElementById('title');
    input.value = '  beli   kopi  ';
    document.getElementById('new-todo').dispatchEvent(new Event('submit', { cancelable: true }));

    await vi.waitFor(() => expect(document.querySelectorAll('#list .item')).toHaveLength(1));
    expect(input.value).toBe('');
    const [url, init] = fetchMock.mock.calls.at(-1);
    expect(url).toBe('/api/todos');
    expect(JSON.parse(init.body)).toEqual({ title: 'beli kopi' });
  });

  it('blank submit shows a validation error and does not call the API', async () => {
    const fetchMock = vi.fn(async () => jsonResponse([]));
    vi.stubGlobal('fetch', fetchMock);

    await import('./main.js');
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    document.getElementById('title').value = '   ';
    document.getElementById('new-todo').dispatchEvent(new Event('submit', { cancelable: true }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const error = document.getElementById('error');
    expect(error.hidden).toBe(false);
    expect(error.textContent).toMatch(/1–120/);
  });

  it('surfaces API failures from the server message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'title must not be empty' }, 400)));

    await import('./main.js');

    await vi.waitFor(() => expect(document.getElementById('error').hidden).toBe(false));
    expect(document.getElementById('error').textContent).toBe('title must not be empty');
    expect(document.getElementById('health').dataset.state).toBe('error');
  });

  it('toggling a checkbox patches the todo and moves it to done', async () => {
    const fetchMock = vi.fn(async (url, init) => {
      if (!init?.method) return jsonResponse([{ id: 3, title: 'task', done: false }]);
      return jsonResponse({ id: 3, title: 'task', done: true });
    });
    vi.stubGlobal('fetch', fetchMock);

    await import('./main.js');
    await vi.waitFor(() => expect(document.querySelectorAll('#list .item')).toHaveLength(1));

    const checkbox = document.querySelector('#list input[type="checkbox"]');
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));

    await vi.waitFor(() => expect(document.querySelector('#list .item').classList.contains('done')).toBe(true));
    const [url, init] = fetchMock.mock.calls.at(-1);
    expect(url).toBe('/api/todos/3');
    expect(init.method).toBe('PATCH');
  });

  it('clicking the health badge reflects the health endpoint', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url === '/api/health') return jsonResponse({ status: 'ok', environment: 'staging', version: '1.0.0', commit: 'abc', todos: 3 });
      return jsonResponse([]);
    });
    vi.stubGlobal('fetch', fetchMock);

    await import('./main.js');
    await vi.waitFor(() => expect(document.querySelectorAll('#list .item')).toHaveLength(0));

    document.getElementById('health').dispatchEvent(new Event('click'));

    await vi.waitFor(() => expect(document.getElementById('health').textContent).toBe('health: ok · staging · 3 todo'));
    expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.anything());
  });

  it('clicking the health badge falls back to "local" when environment is missing', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url === '/api/health') return jsonResponse({ status: 'ok', todos: 0 });
      return jsonResponse([]);
    });
    vi.stubGlobal('fetch', fetchMock);

    await import('./main.js');
    await vi.waitFor(() => expect(document.querySelectorAll('#list .item')).toHaveLength(0));

    document.getElementById('health').dispatchEvent(new Event('click'));

    await vi.waitFor(() => expect(document.getElementById('health').textContent).toBe('health: ok · local · 0 todo'));
    expect(document.getElementById('health').dataset.state).toBe('ok');
  });

  it('the badge turns to error when health reports a non-ok status', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url === '/api/health') return jsonResponse({ status: 'degraded', environment: 'production', todos: 1 });
      return jsonResponse([]);
    });
    vi.stubGlobal('fetch', fetchMock);

    await import('./main.js');
    await vi.waitFor(() => expect(document.querySelectorAll('#list .item')).toHaveLength(0));

    document.getElementById('health').dispatchEvent(new Event('click'));

    await vi.waitFor(() => expect(document.getElementById('health').dataset.state).toBe('error'));
    expect(document.getElementById('health').textContent).toBe('health: degraded · production · 1 todo');
  });

  it('deleting removes the row after the API confirms', async () => {
    const fetchMock = vi.fn(async (url, init) => {
      if (!init?.method) return jsonResponse([{ id: 4, title: 'hapus aku', done: false }]);
      return new Response(null, { status: 204 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await import('./main.js');
    await vi.waitFor(() => expect(document.querySelectorAll('#list .item')).toHaveLength(1));

    document.querySelector('#list .del').dispatchEvent(new Event('click'));

    await vi.waitFor(() => expect(document.querySelectorAll('#list .item')).toHaveLength(0));
    expect(document.getElementById('empty').hidden).toBe(false);
    expect(fetchMock.mock.calls.at(-1)[1].method).toBe('DELETE');
  });
});
