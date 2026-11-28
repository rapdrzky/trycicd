const routes = [
  { method: 'GET', path: /^\/api\/health$/, handler: ({ store, config }) => ({ status: 200, body: { status: 'ok', environment: config.environment, version: config.version, commit: config.commit, todos: store.list().length } }) },
  { method: 'GET', path: /^\/api\/todos$/, handler: ({ store }) => ({ status: 200, body: store.list() }) },
  {
    method: 'POST',
    path: /^\/api\/todos$/,
    handler: ({ store, body }) => ({ status: 201, body: store.create(body?.title) }),
  },
  {
    method: 'PATCH',
    path: /^\/api\/todos\/(\d+)$/,
    handler: ({ store, body, params }) => {
      const updated = store.update(params[0], body ?? {});
      return updated ? { status: 200, body: updated } : { status: 404, body: { error: 'Todo not found' } };
    },
  },
  {
    method: 'DELETE',
    path: /^\/api\/todos\/(\d+)$/,
    handler: ({ store, params }) => (store.remove(params[0]) ? { status: 204 } : { status: 404, body: { error: 'Todo not found' } }),
  },
];

export function handleRequest({ method = 'GET', pathname, body, store, config }) {
  let pathMatched = false;
  for (const route of routes) {
    const match = route.path.exec(pathname);
    if (!match) continue;
    pathMatched = true;
    if (route.method === method) return route.handler({ store, config, body, params: match.slice(1) });
  }
  return pathMatched
    ? { status: 405, body: { error: 'Method not allowed' } }
    : { status: 404, body: { error: 'Not found' } };
}
