import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { TodoStore } from '../src/store.js';

/** Integration tests for app.js branches the CRUD tests never reach. */
const servers = [];

async function serve(options) {
  const app = createApp(options);
  const server = createServer(app);
  servers.push(server);
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return `http://127.0.0.1:${server.address().port}`;
}

after(async () => {
  await Promise.all(servers.map((server) => new Promise((ok) => server.close(ok))));
});

test('a store that throws maps to a 500 with a generic message', async () => {
  const failing = {
    list() {
      throw new Error('secret internal detail');
    },
  };
  const base = await serve({ store: failing, config: readConfig({ APP_ENV: 'dev' }) });

  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'Internal error' });
});

test('DELETE responds 204 with an empty body', async () => {
  const base = await serve({ store: new TodoStore(['x']), config: readConfig({}) });
  const created = await fetch(`${base}/api/todos`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'delete me' }),
  }).then((r) => r.json());

  const res = await fetch(`${base}/api/todos/${created.id}`, { method: 'DELETE' });
  assert.equal(res.status, 204);
  assert.equal(await res.text(), '');
});

test('static hosting serves files from publicDir with the right content type', async () => {
  const root = await mkdtemp(join(tmpdir(), 'app-static-'));
  try {
    await writeFile(join(root, 'index.html'), '<h1>hello</h1>');
    await writeFile(join(root, 'app.js'), 'console.log(1)');
    const base = await serve({ store: new TodoStore(), config: readConfig({}), publicDir: root });

    const html = await fetch(`${base}/`);
    assert.equal(html.status, 200);
    assert.equal(html.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(await html.text(), '<h1>hello</h1>');

    const js = await fetch(`${base}/app.js`);
    assert.equal(js.headers.get('content-type'), 'text/javascript; charset=utf-8');
    assert.equal(await js.text(), 'console.log(1)');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('POST without a body is a 400 from title validation, not a crash', async () => {
  const base = await serve({ store: new TodoStore(), config: readConfig({}) });
  const res = await fetch(`${base}/api/todos`, { method: 'POST' });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /title must be a string/);
});
