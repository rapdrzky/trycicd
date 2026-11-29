import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readConfig } from '../src/config.js';
import { DIST_DIR, close, start } from '../src/index.js';
import { TodoStore } from '../src/store.js';

/** Tests for the process-level bootstrap: bind, serve, shut down. */

test('start() binds an ephemeral port and serves the app', async () => {
  const server = await start({ port: 0, host: '127.0.0.1', store: new TodoStore(['wired']), config: readConfig({ APP_ENV: 'staging' }) });
  try {
    const { port } = server.address();
    assert.ok(Number.isInteger(port) && port > 0, 'server must report the bound port');

    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.environment, 'staging');
    assert.equal(body.todos, 1);
  } finally {
    await close(server);
  }
});

test('close() stops the server so the port is no longer served', async () => {
  const server = await start({ port: 0, host: '127.0.0.1', store: new TodoStore(), config: readConfig({}) });
  const { port } = server.address();
  await close(server);

  assert.equal(server.listening, false);
  await assert.rejects(() => fetch(`http://127.0.0.1:${port}/api/health`));
});

test('start() without options uses environment defaults for port, host, store and config', async () => {
  const saved = { PORT: process.env.PORT, HOST: process.env.HOST, APP_ENV: process.env.APP_ENV };
  process.env.PORT = '0';
  delete process.env.HOST;
  delete process.env.APP_ENV;
  let server;
  try {
    server = await start();
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.environment, 'local');
    assert.equal(body.todos, 0, 'the default store starts empty');
  } finally {
    if (server) await close(server);
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('start() rejects an invalid APP_ENV instead of listening', async () => {
  const original = process.env.APP_ENV;
  process.env.APP_ENV = 'prod';
  try {
    await assert.rejects(() => start({ port: 0, host: '127.0.0.1' }), /APP_ENV must be one of/);
  } finally {
    if (original === undefined) delete process.env.APP_ENV;
    else process.env.APP_ENV = original;
  }
});

test('start() rejects when the port is already in use', async () => {
  const first = await start({ port: 0, host: '127.0.0.1', store: new TodoStore(), config: readConfig({}) });
  const { port } = first.address();
  try {
    await assert.rejects(() => start({ port, host: '127.0.0.1', store: new TodoStore(), config: readConfig({}) }), (err) => err.code === 'EADDRINUSE');
  } finally {
    await close(first);
  }
});

test('DIST_DIR points at the built frontend directory', () => {
  assert.match(DIST_DIR.replaceAll('\\', '/'), /\/frontend\/dist$/);
});
