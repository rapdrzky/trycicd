import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Two modes:
 *  - local (default): spawn backend/src/main.js on a random port, needs frontend/dist
 *  - remote: set QA_BASE_URL to test an already running deployment
 *
 * QA_ENV=dev|staging|production asserts the health endpoint reports that environment.
 * QA_COMMIT=<sha> asserts the deployment serves that commit.
 */
const external = process.env.QA_BASE_URL?.replace(/\/$/, '');
const expectedEnv = process.env.QA_ENV;
const expectedCommit = process.env.QA_COMMIT;

let child;

function spawnServer() {
  const indexFile = resolve(root, 'frontend/dist/index.html');
  if (!existsSync(indexFile)) {
    console.error('frontend/dist missing — run `npm run build` before QA.');
    process.exit(1);
  }

  child = spawn(process.execPath, [resolve(root, 'backend/src/main.js')], {
    cwd: root,
    env: { ...process.env, PORT: '0', APP_ENV: expectedEnv ?? 'dev' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  return new Promise((ok, fail) => {
    let out = '';
    const onData = (chunk) => {
      out += chunk.toString();
      const match = /http:\/\/localhost:(\d+)/.exec(out);
      if (match) {
        child.stdout.off('data', onData);
        ok(`http://localhost:${match[1]}`);
      }
    };
    child.stdout.on('data', onData);
    child.once('exit', (code) => fail(new Error(`server exited early (code ${code}): ${out}`)));
  });
}

let base;
try {
  base = external ?? (await spawnServer());
} catch (err) {
  console.error(err.message);
  child?.kill();
  process.exit(1);
}

const cases = [];
function check(name, fn) {
  cases.push({ name, fn });
}

const json = async (path, init) => {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: init?.body ? { 'content-type': 'application/json' } : undefined,
  });
  const text = await res.text();
  return { res, body: text ? JSON.parse(text) : null };
};

let createdId;

check('GET /api/health → 200 ok', async () => {
  const { res, body } = await json('/api/health');
  if (res.status !== 200 || body.status !== 'ok') throw new Error(`got ${res.status} ${JSON.stringify(body)}`);
});

check('health reports the expected environment and commit', async () => {
  const { body } = await json('/api/health');
  if (expectedEnv && body.environment !== expectedEnv) throw new Error(`environment ${body.environment} != ${expectedEnv}`);
  if (expectedCommit && !String(body.commit).startsWith(expectedCommit)) throw new Error(`commit ${body.commit} != ${expectedCommit}`);
});

check('GET /api/todos → array', async () => {
  const { res, body } = await json('/api/todos');
  if (res.status !== 200 || !Array.isArray(body)) throw new Error(`got ${res.status}`);
});

check('GET /api/todos items match the Todo contract', async () => {
  const { body } = await json('/api/todos');
  if (!Array.isArray(body)) throw new Error('body is not an array');
  for (const [index, todo] of body.entries()) {
    const where = `items[${index}]`;
    if (!Number.isInteger(todo.id) || todo.id <= 0) throw new Error(`${where}.id must be a positive integer`);
    if (typeof todo.title !== 'string' || todo.title.trim() === '') throw new Error(`${where}.title must be a non-empty string`);
    if (typeof todo.done !== 'boolean') throw new Error(`${where}.done must be a boolean`);
    if (typeof todo.createdAt !== 'string' || Number.isNaN(Date.parse(todo.createdAt))) throw new Error(`${where}.createdAt must be an ISO date`);
  }
});

check('POST /api/todos → 201 and persists', async () => {
  const { res, body } = await json('/api/todos', { method: 'POST', body: JSON.stringify({ title: 'QA smoke item' }) });
  if (res.status !== 201) throw new Error(`expected 201, got ${res.status}`);
  createdId = body.id;
  const list = await json('/api/todos');
  if (!list.body.some((t) => t.id === createdId)) throw new Error('created todo missing from list');
});

check('POST /api/todos empty title → 400', async () => {
  const { res, body } = await json('/api/todos', { method: 'POST', body: JSON.stringify({ title: '  ' }) });
  if (res.status !== 400 || !body.error) throw new Error(`expected 400, got ${res.status}`);
});

check('PATCH /api/todos/:id marks done', async () => {
  const { res, body } = await json(`/api/todos/${createdId}`, { method: 'PATCH', body: JSON.stringify({ done: true }) });
  if (res.status !== 200 || body.done !== true) throw new Error(`got ${res.status} ${JSON.stringify(body)}`);
});

check('PATCH unknown id → 404', async () => {
  const { res } = await json('/api/todos/999999', { method: 'PATCH', body: JSON.stringify({ done: true }) });
  if (res.status !== 404) throw new Error(`expected 404, got ${res.status}`);
});

check('DELETE /api/todos/:id → 204 then gone', async () => {
  const del = await fetch(`${base}/api/todos/${createdId}`, { method: 'DELETE' });
  if (del.status !== 204) throw new Error(`expected 204, got ${del.status}`);
  const again = await fetch(`${base}/api/todos/${createdId}`, { method: 'DELETE' });
  if (again.status !== 404) throw new Error(`expected 404 on second delete, got ${again.status}`);
});

check('GET / serves built index.html', async () => {
  const res = await fetch(`${base}/`);
  const html = await res.text();
  if (res.status !== 200 || !html.includes('TryCI/CD')) throw new Error(`got ${res.status}`);
});

check('static path traversal blocked', async () => {
  const res = await fetch(`${base}/../package.json`);
  if (res.status === 200) throw new Error('traversal served a file');
});

check('unknown api path → 404, bad method → 405', async () => {
  const missing = await fetch(`${base}/api/nope`);
  if (missing.status !== 404) throw new Error(`expected 404, got ${missing.status}`);
  const wrong = await fetch(`${base}/api/todos`, { method: 'PUT' });
  if (wrong.status !== 405) throw new Error(`expected 405, got ${wrong.status}`);
});

let failed = 0;
for (const { name, fn } of cases) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL ${name}: ${err.message}`);
  }
}

child?.kill();
console.log(`\n${cases.length - failed}/${cases.length} QA checks passed (${external ? `remote ${base}` : 'local build'})`);
process.exit(failed === 0 ? 0 : 1);
