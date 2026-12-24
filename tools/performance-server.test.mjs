import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { gunzipSync } from 'node:zlib';
import { createPerformanceServer } from './performance-server.mjs';

function get(port, path, headers = {}, method = 'GET') {
  return new Promise((accept, reject) => {
    const req = request({ hostname: '127.0.0.1', port, path, headers, method }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () =>
        accept({
          status: response.statusCode,
          headers: response.headers,
          body: Buffer.concat(chunks),
        }),
      );
    });
    req.on('error', reject);
    req.end();
  });
}

test('serves built bytes with verified gzip/cache and confines the fixture to its document root', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'dh-performance-'));
  const root = join(directory, 'dist');
  await mkdir(root);
  const script = 'export const value = 13;\n'.repeat(100);
  await writeFile(join(root, 'index.html'), '<main>Dạ Hành</main>');
  await writeFile(join(root, 'game.js'), script);
  await writeFile(join(directory, 'secret.txt'), 'outside document root');
  await symlink(join(directory, 'secret.txt'), join(root, 'outside.txt'));
  const server = await createPerformanceServer(root, 0);
  t.after(async () => {
    await new Promise((accept) => server.close(accept));
    await rm(directory, { recursive: true, force: true });
  });
  const port = server.address().port;
  assert.equal(server.address().address, '127.0.0.1');
  const compressed = await get(port, '/game.js', { 'Accept-Encoding': 'gzip, deflate' });
  assert.equal(compressed.status, 200);
  assert.equal(compressed.headers['content-encoding'], 'gzip');
  assert.equal(gunzipSync(compressed.body).toString(), script);
  assert.ok(compressed.body.length < Buffer.byteLength(script));
  assert.equal(Number(compressed.headers['content-length']), compressed.body.length);
  assert.equal(compressed.headers.vary, 'Accept-Encoding');
  assert.equal(compressed.headers['cache-control'], 'public, max-age=86400');
  const identity = await get(port, '/game.js', { 'Accept-Encoding': 'gzip;q=0' });
  assert.equal(identity.headers['content-encoding'], undefined);
  assert.equal(identity.body.toString(), script);
  const head = await get(port, '/', {}, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body.length, 0);
  assert.equal(head.headers['cache-control'], 'no-cache');
  assert.equal((await get(port, '/outside.txt')).status, 403);
  assert.equal((await get(port, '/..%2fsecret.txt')).status, 403);
  assert.equal((await get(port, '/missing.js')).status, 404);
  assert.equal((await get(port, '/%ZZ')).status, 400);
  assert.equal((await get(port, '/', {}, 'POST')).status, 405);
});
