const MAX_TITLE = 120;

export class TodoStore {
  #items = new Map();
  #nextId = 1;

  constructor(seed = []) {
    for (const title of seed) this.create(title);
  }

  list() {
    return [...this.#items.values()];
  }

  get(id) {
    return this.#items.get(Number(id));
  }

  create(title) {
    const clean = validateTitle(title);
    const todo = { id: this.#nextId++, title: clean, done: false, createdAt: new Date().toISOString() };
    this.#items.set(todo.id, todo);
    return todo;
  }

  update(id, patch = {}) {
    const todo = this.#items.get(Number(id));
    if (!todo) return null;
    if ('title' in patch) todo.title = validateTitle(patch.title);
    if ('done' in patch) {
      if (typeof patch.done !== 'boolean') throw bad('done must be a boolean');
      todo.done = patch.done;
    }
    return todo;
  }

  remove(id) {
    return this.#items.delete(Number(id));
  }

  clear() {
    this.#items.clear();
  }
}

function bad(message) {
  return Object.assign(new Error(message), { status: 400 });
}

export function validateTitle(title) {
  if (typeof title !== 'string') throw bad('title must be a string');
  const clean = title.trim();
  if (clean.length === 0) throw bad('title must not be empty');
  if (clean.length > MAX_TITLE) throw bad(`title must be at most ${MAX_TITLE} characters`);
  return clean;
}
