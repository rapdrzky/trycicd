export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, init = {}) {
  const res = await fetch(path, {
    ...init,
    headers: init.body ? { 'content-type': 'application/json' } : undefined,
  });

  if (res.status === 204) return null;
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) throw new ApiError(data?.error ?? `HTTP ${res.status}`, res.status);
  return data;
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const api = {
  health: () => request('/api/health'),
  list: () => request('/api/todos'),
  create: (title) => request('/api/todos', { method: 'POST', body: JSON.stringify({ title }) }),
  toggle: (id, done) => request(`/api/todos/${id}`, { method: 'PATCH', body: JSON.stringify({ done }) }),
  remove: (id) => request(`/api/todos/${id}`, { method: 'DELETE' }),
};
