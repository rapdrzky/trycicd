import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { decodePath, readStatic, resolveStatic } from '../src/static.js';

test('decodePath rejects a malformed percent-escape with status 400', () => {
  assert.throws(() => decodePath('/%E0%A4%A'), (err) => err.status === 400);
  assert.equal(decodePath('/a%20b'), '/a b');
});

test('resolveStatic returns null for missing files, directories and traversal', async () => {
  const root = await mkdtemp(join(tmpdir(), 'static-'));
  try {
    assert.equal(await resolveStatic(root, '/missing.html'), null);
    assert.equal(await resolveStatic(root, '/../secret.txt'), null);
    assert.equal(await resolveStatic(root, '/%2e%2e/secret.txt'), null);
    assert.equal(await resolveStatic('', '/index.html'), null);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('readStatic serves index.html at / with a text/html content type', async () => {
  const root = await mkdtemp(join(tmpdir(), 'static-'));
  try {
    await writeFile(join(root, 'index.html'), '<h1>ok</h1>');
    const res = await readStatic(root, '/');
    assert.equal(res.status, 200);
    assert.equal(res.headers['content-type'], 'text/html; charset=utf-8');
    assert.equal(res.body.toString(), '<h1>ok</h1>');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('resolveStatic serves file names containing ".." but still blocks traversal', async () => {
  const root = await mkdtemp(join(tmpdir(), 'static-'));
  try {
    await writeFile(join(root, 'a..b.js'), 'ok');

    const found = await resolveStatic(root, '/a..b.js');
    assert.equal(found.type, 'text/javascript; charset=utf-8');
    assert.equal(await readFile(found.file, 'utf8'), 'ok');

    assert.equal(await resolveStatic(root, '/../secret.txt'), null);
    assert.equal(await resolveStatic(root, '/%2e%2e/secret.txt'), null);
    assert.equal(await resolveStatic(root, '/../../etc/passwd'), null);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('readStatic reports an unknown extension as octet-stream', async () => {
  const root = await mkdtemp(join(tmpdir(), 'static-'));
  try {
    await writeFile(join(root, 'data.bin'), 'raw');
    const res = await readStatic(root, '/data.bin');
    assert.equal(res.headers['content-type'], 'application/octet-stream');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('readStatic throws 400 on bad encoding even when the file is absent', async () => {
  const root = await mkdtemp(join(tmpdir(), 'static-'));
  try {
    await assert.rejects(() => readStatic(root, '/%E0%A4%A'), (err) => err.status === 400);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});