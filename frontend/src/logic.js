/** Pure helpers — unit tested, no DOM, no fetch. */

export function normalizeTitle(input) {
  return typeof input === 'string' ? input.trim().replace(/\s+/g, ' ') : '';
}

export function isValidTitle(input) {
  const t = normalizeTitle(input);
  return t.length > 0 && t.length <= 120;
}

export function countDone(todos) {
  return todos.filter((t) => t.done).length;
}

export function summarize(todos) {
  const done = countDone(todos);
  return { total: todos.length, done, open: todos.length - done };
}

/** Insert or replace by id, preserving server order for new items (append). */
export function upsert(todos, todo) {
  const index = todos.findIndex((t) => t.id === todo.id);
  if (index === -1) return [...todos, todo];
  const next = [...todos];
  next[index] = todo;
  return next;
}

export function removeById(todos, id) {
  return todos.filter((t) => t.id !== id);
}

/** Sort open first, then newest first. Stable, non-mutating. */
export function sortTodos(todos) {
  return todos
    .map((todo, order) => ({ todo, order }))
    .sort((a, b) => Number(a.todo.done) - Number(b.todo.done) || b.todo.id - a.todo.id || a.order - b.order)
    .map(({ todo }) => todo);
}

export function describeError(err) {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err.length > 0) return err;
  return 'Terjadi kesalahan tidak dikenal';
}
