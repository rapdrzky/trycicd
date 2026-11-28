import './style.css';
import { api } from './api.js';
import { describeError, isValidTitle, normalizeTitle, removeById, sortTodos, summarize, upsert } from './logic.js';

const listEl = document.getElementById('list');
const emptyEl = document.getElementById('empty');
const errorEl = document.getElementById('error');
const formEl = document.getElementById('new-todo');
const titleEl = document.getElementById('title');
const healthEl = document.getElementById('health');

let todos = [];

function showError(message) {
  if (!message) {
    errorEl.hidden = true;
    errorEl.textContent = '';
    return;
  }
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function element(tag, props = {}) {
  return Object.assign(document.createElement(tag), props);
}

function renderRow(todo) {
  const li = element('li', { className: todo.done ? 'item done' : 'item' });
  li.dataset.id = String(todo.id);

  const checkbox = element('input', { type: 'checkbox', checked: todo.done, id: `todo-${todo.id}` });
  checkbox.addEventListener('change', () => {
    toggle(todo.id, checkbox.checked);
  });

  const label = element('label', { htmlFor: `todo-${todo.id}`, textContent: todo.title });

  const del = element('button', { type: 'button', className: 'del', textContent: 'Hapus', title: `Hapus "${todo.title}"` });
  del.addEventListener('click', () => remove(todo.id));

  li.append(checkbox, label, del);
  return li;
}

function render() {
  const sorted = sortTodos(todos);
  listEl.replaceChildren(...sorted.map(renderRow));
  emptyEl.hidden = sorted.length > 0;
  updateHealth();
}

function updateHealth() {
  const { total, done } = summarize(todos);
  healthEl.textContent = `health: ok · ${done}/${total} selesai`;
  healthEl.dataset.state = 'ok';
}

async function guard(fn) {
  showError(null);
  try {
    await fn();
  } catch (err) {
    showError(describeError(err));
    healthEl.textContent = `health: error`;
    healthEl.dataset.state = 'error';
  }
}

async function refresh() {
  todos = await api.list();
  render();
}

function toggle(id, done) {
  return guard(async () => {
    const updated = await api.toggle(id, done);
    todos = upsert(todos, updated);
    render();
  });
}

function remove(id) {
  return guard(async () => {
    await api.remove(id);
    todos = removeById(todos, id);
    render();
  });
}

formEl.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = normalizeTitle(titleEl.value);
  if (!isValidTitle(title)) {
    showError('Judul harus 1–120 karakter.');
    return;
  }
  return guard(async () => {
    const created = await api.create(title);
    todos = upsert(todos, created);
    titleEl.value = '';
    render();
  });
});

healthEl.addEventListener('click', () => {
  guard(async () => {
    const health = await api.health();
    healthEl.textContent = `health: ${health.status} · ${health.environment ?? 'local'} · ${health.todos} todo`;
    healthEl.dataset.state = health.status === 'ok' ? 'ok' : 'error';
  });
});

guard(refresh);
