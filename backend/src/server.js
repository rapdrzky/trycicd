import { mkdir, readFile, stat } from 'node:fs/promises';
import http from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig } from './config.js';
import { handleRequest } from './routes.js';
import { TodoStore } from './store.js';

const here = dirname(fileURLToPath(import.meta.url));
const DIST_DIR = resolve(here, '../../frontend/dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

async function serveStatic(pathname) {
  let rel = normalize(decodeURIComponent(pathname));
  if (rel.includes('..')) return null;
  if (rel === '/' || rel === '\\') rel = '/index.html';
  const file = join(DIST_DIR, rel);
  if (!file.startsWith(DIST_DIR)) return null;

  try {
    const info = await stat(file);
    if (!info.isFile()) return null;
    return {
      status: 200,
      headers: { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' },
      body: await readFile(file),
    };
  } catch {
    return null;
  }
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16 * 1024) throw Object.assign(new Error('Payload too large'), { status: 413 });
    chunks.push(chunk);
  }
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON body'), { status: 400 });
  }
}

export function createServer({ store = new TodoStore(), config = readConfig() } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let result;

    try {
      if (url.pathname.startsWith('/api/')) {
        const body = req.method === 'POST' || req.method === 'PATCH' ? await readJson(req) : undefined;
        result = await handleRequest({ method: req.method, pathname: url.pathname, body, store, config });
      } else {
        result = await serveStatic(url.pathname);
      }
    } catch (err) {
      result = { status: err.status ?? 500, body: { error: err.message } };
    }

    if (!result) {
      result = { status: 404, body: { error: 'Not found' } };
    }

    const payload =
      result.body === undefined ? '' : typeof result.body === 'string' || Buffer.isBuffer(result.body) ? result.body : JSON.stringify(result.body);

    res.writeHead(result.status, {
      'content-type': 'application/json; charset=utf-8',
      ...result.headers,
    });
    res.end(payload);
  });
}

export async function start({ port = Number(process.env.PORT ?? 3000), host = '0.0.0.0' } = {}) {
  const server = createServer();
  await new Promise((ok) => server.listen(port, host, ok));
  await mkdir(DIST_DIR, { recursive: true });
  const { port: bound } = server.address();
  console.log(`API listening on http://localhost:${bound}`);
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start();
}
