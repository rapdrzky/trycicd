import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { TodoStore } from '../src/store.js';

/**
 * Integration tests: real http.Server on an ephemeral port, real fetch.
 * Complements the unit tests by covering readJson, static serving, error mapping
 * and security headers — the wiring that unit tests deliberately skip.
 */
let server;
let base;

before(async () => {
  const app = createApp({
    store: new TodoStore(),
    config: readConfig({ APP_ENV: 'dev', GIT_COMMIT: 'abc1234', APP_VERSION: '9.9.9' }),
  });
  server = (await import('node:http')).createServer(app);
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((ok) => server.close(ok));
});

const send = (path, init) =>
  fetch(`${base}${path}`, {
    ...init,
    headers: init?.body !== undefined ? { 'content-type': 'application/json' } : undefined,
  });

test('GET /api/health exposes environment metadata and security headers', async () => {
  const res = await send('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  const body = await res.json();
  assert.equal(body.environment, 'dev');
  assert.equal(body.commit, 'abc1234');
  assert.equal(body.version, '9.9.9');
});

test('POST /api/todos then GET returns the created todo', async () => {
  const created = await send('/api/todos', { method: 'POST', body: JSON.stringify({ title: '  integration  ' }) });
  assert.equal(created.status, 201);
  const todo = await created.json();
  assert.equal(todo.title, 'integration');
  assert.equal(todo.done, false);

  const list = await (await send('/api/todos')).json();
  assert.deepEqual(
    list.map((t) => t.id),
    [todo.id],
  );
});

test('malformed JSON body is rejected with 400', async () => {
  const res = await send('/api/todos', { method: 'POST', body: '{oops' });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'Invalid JSON body');
});

test('body larger than 16 KB is rejected with 413', async () => {
  const res = await send('/api/todos', { method: 'POST', body: JSON.stringify({ title: 'x'.repeat(20 * 1024) }) });
  assert.equal(res.status, 413);
});


test('malformed percent-escape in a static path is 400, not 500 or 404', async () => {
  const res = await send('/%E0%A4%A');
  assert.equal(res.status, 400);
});

test('unknown api route is 404 JSON, wrong method is 405', async () => {
  assert.equal((await send('/api/unknown')).status, 404);
  assert.equal((await send('/api/todos', { method: 'PUT' })).status, 405);
});

test('static serving is disabled when no publicDir is configured', async () => {
  const res = await send('/');
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error, 'Not found');
});