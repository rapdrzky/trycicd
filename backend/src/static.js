import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 });
}

/**
 * Decode a URL pathname into a root-relative path.
 * Throws 400 on a malformed percent-escape, so bad input never becomes a 500.
 */
export function decodePath(pathname) {
  try {
    return decodeURIComponent(pathname);
  } catch {
    throw badRequest('Malformed URL encoding');
  }
}

/**
 * Resolve a URL pathname inside `root`, or return null when the file is missing,
 * escapes the root, or is not a regular file.
 */
export async function resolveStatic(root, pathname) {
  const rel = normalize(decodePath(pathname));
  if (!root) return null;
  if (rel.includes('..')) return null;
  if (rel === '/' || rel === '\\') return resolveStatic(root, '/index.html');

  const file = join(root, rel);
  if (file !== root && !file.startsWith(root + sep)) return null;

  try {
    const info = await stat(file);
    if (!info.isFile()) return null;
    return { file, type: MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' };
  } catch {
    return null;
  }
}

export async function readStatic(root, pathname) {
  // Decode even when the file is absent: the caller must see 400 for bad input.
  decodePath(pathname);
  const found = await resolveStatic(root, pathname);
  if (!found) return null;
  return { status: 200, headers: { 'content-type': found.type }, body: await readFile(found.file) };
}