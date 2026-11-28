import assert from 'node:assert/strict';
import test from 'node:test';
import { handleRequest } from '../src/routes.js';
import { TodoStore, validateTitle } from '../src/store.js';

function freshStore() {
  return new TodoStore(['write tests', 'ship ci']);
}

test('validateTitle rejects empty, non-string and oversized titles', () => {
  assert.throws(() => validateTitle('   '), /must not be empty/);
  assert.throws(() => validateTitle(42), /must be a string/);
  assert.throws(() => validateTitle('x'.repeat(121)), /at most 120/);
  assert.equal(validateTitle('  ok  '), 'ok');
});

test('TodoStore create/list/update/remove round trip', () => {
  const store = freshStore();
  assert.equal(store.list().length, 2);

  const created = store.create('third');
  assert.equal(created.done, false);
  assert.deepEqual(store.get(created.id), created);

  store.update(created.id, { done: true, title: ' renamed ' });
  assert.equal(store.get(created.id).done, true);
  assert.equal(store.get(created.id).title, 'renamed');

  assert.equal(store.remove(created.id), true);
  assert.equal(store.remove(created.id), false);
  assert.equal(store.get(created.id), undefined);
});

test('TodoStore update throws on bad done flag and missing todo returns null', () => {
  const store = freshStore();
  assert.throws(() => store.update(1, { done: 'yes' }), /done must be a boolean/);
  assert.equal(store.update(999, { done: true }), null);
});

test('TodoStore clear empties the store and reuses ids independently', () => {
  const store = freshStore();
  store.clear();
  assert.deepEqual(store.list(), []);
  assert.equal(store.create('after clear').id, 3);
  const other = new TodoStore();
  assert.equal(other.create('fresh store').id, 1);
});

test('GET /api/health reports ok and todo count', () => {
  const res = handleRequest({ method: 'GET', pathname: '/api/health', store: freshStore() });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ok', todos: 2 });
});

test('GET /api/todos lists seeded todos', () => {
  const res = handleRequest({ method: 'GET', pathname: '/api/todos', store: freshStore() });
  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.map((t) => t.title),
    ['write tests', 'ship ci'],
  );
});

test('POST /api/todos creates a todo with 201', () => {
  const store = freshStore();
  const res = handleRequest({ method: 'POST', pathname: '/api/todos', body: { title: 'new item' }, store });
  assert.equal(res.status, 201);
  assert.equal(res.body.title, 'new item');
  assert.equal(store.list().length, 3);
});

test('POST /api/todos with empty title surfaces 400 from validation', () => {
  assert.throws(
    () => handleRequest({ method: 'POST', pathname: '/api/todos', body: { title: '' }, store: freshStore() }),
    (err) => err.status === 400,
  );
});

test('PATCH /api/todos/:id toggles done, 404 for unknown id', () => {
  const store = freshStore();
  const ok = handleRequest({ method: 'PATCH', pathname: '/api/todos/1', body: { done: true }, store });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.done, true);

  const missing = handleRequest({ method: 'PATCH', pathname: '/api/todos/404', body: { done: true }, store });
  assert.equal(missing.status, 404);
});

test('DELETE /api/todos/:id returns 204 then 404', () => {
  const store = freshStore();
  assert.equal(handleRequest({ method: 'DELETE', pathname: '/api/todos/1', store }).status, 204);
  assert.equal(handleRequest({ method: 'DELETE', pathname: '/api/todos/1', store }).status, 404);
});

test('unknown API path returns 404, wrong method returns 405', () => {
  const store = freshStore();
  assert.equal(handleRequest({ method: 'GET', pathname: '/api/nope', store }).status, 404);
  assert.equal(handleRequest({ method: 'PUT', pathname: '/api/todos', store }).status, 405);
});
