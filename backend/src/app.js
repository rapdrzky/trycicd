import { readConfig } from './config.js';
import { handleRequest } from './routes.js';
import { readStatic } from './static.js';
import { TodoStore } from './store.js';

const MAX_BODY_BYTES = 16 * 1024;

export const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
};

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw httpError(413, 'Payload too large');
    chunks.push(chunk);
  }
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw httpError(400, 'Invalid JSON body');
  }
}

/**
 * Pure factory: no listen, no filesystem access at import time.
 * `store`, `config`, and `publicDir` are injected so tests never share state
 * and the same app can be mounted with or without static hosting.
 */
export function createApp({ store = new TodoStore(), config = readConfig(), publicDir } = {}) {
  return async function handler(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let result;

    try {
      if (url.pathname.startsWith('/api/')) {
        const body = req.method === 'POST' || req.method === 'PATCH' ? await readJson(req) : undefined;
        result = await handleRequest({ method: req.method, pathname: url.pathname, body, store, config });
      } else {
        // Decoding happens even when static hosting is off, so a malformed URL
        // is a 400 either way instead of silently degrading to a 404.
        result = await readStatic(publicDir ?? '', url.pathname);
      }
    } catch (err) {
      result = { status: err.status ?? 500, body: { error: err.status ? err.message : 'Internal error' } };
    }

    if (!result) result = { status: 404, body: { error: 'Not found' } };

    const payload =
      result.body === undefined ? '' : typeof result.body === 'string' || Buffer.isBuffer(result.body) ? result.body : JSON.stringify(result.body);

    res.writeHead(result.status, {
      'content-type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...result.headers,
    });
    res.end(payload);
  };
}

export { readConfig, TodoStore, MAX_BODY_BYTES };