import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
};

/** Loopback-only measurement fixture, not a deployment server or game backend. */
export async function createPerformanceServer(directory, port = 4183) {
  const root = await realpath(directory);
  const server = createServer(async (request, response) => {
    try {
      if (!['GET', 'HEAD'].includes(request.method)) {
        response.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const candidate = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
      if (!candidate.startsWith(root + sep)) {
        response.writeHead(403).end();
        return;
      }
      const path = await realpath(candidate);
      if (!path.startsWith(root + sep) || !(await stat(path)).isFile()) {
        response.writeHead(403).end();
        return;
      }
      const type = mime[extname(path)] ?? 'application/octet-stream';
      const raw = await readFile(path);
      const compressed =
        /(?:^|,)\s*gzip(?:\s*;\s*q=(?!0(?:\.0*)?(?:\s|,|$))[\d.]+)?\s*(?:,|$)/.test(
          request.headers['accept-encoding'] ?? '',
        ) && /text|javascript|json|svg|wasm/.test(type);
      const body = compressed ? gzipSync(raw) : raw;
      response.writeHead(200, {
        'Content-Type': type,
        'Content-Length': body.length,
        'Cache-Control': extname(path) === '.html' ? 'no-cache' : 'public, max-age=86400',
        Vary: 'Accept-Encoding',
        'X-Content-Type-Options': 'nosniff',
        ...(compressed ? { 'Content-Encoding': 'gzip' } : {}),
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch (error) {
      response.writeHead(error instanceof URIError ? 400 : 404).end();
    }
  });
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', accept);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.argv[2] ?? 4183);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');
  const server = await createPerformanceServer('apps/client/dist', port);
  console.log(`Measurement fixture: http://127.0.0.1:${port} (gzip, no game server)`);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
}
