import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { TodoStore } from './store.js';

const here = dirname(fileURLToPath(import.meta.url));
export const DIST_DIR = resolve(here, '../../frontend/dist');

/** Bind the app to a port. Returns the listening server; caller owns the lifecycle. */
export async function start({ port = Number(process.env.PORT ?? 3000), host = process.env.HOST ?? '0.0.0.0', store, config } = {}) {
  const app = createApp({
    store: store ?? new TodoStore(),
    config: config ?? readConfig(),
    publicDir: DIST_DIR,
  });
  const server = (await import('node:http')).createServer(app);

  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, host, ok);
  });

  const { port: bound } = server.address();
  await mkdir(DIST_DIR, { recursive: true }).catch(() => {});
  console.log(`API listening on http://localhost:${bound} (env=${config?.environment ?? readConfig().environment})`);
  return server;
}

export async function close(server) {
  await new Promise((ok) => server.close(ok));
}

export function isMain() {
  return Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}