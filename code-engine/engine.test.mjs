// Run with: node --test code-engine/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { within, repoFiles, start } from './server.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..'); // the repo this engine folder lives in

test('within keeps a requested path inside the repo', () => {
  // The security-critical line: the browser must not read outside the repo.
  assert.equal(within(ROOT, '../secret'), null);
  assert.equal(within(ROOT, '/etc/passwd'), null);
  assert.equal(within(ROOT, 'a\0b'), null);
  assert.equal(within(ROOT, ''), null);
  assert.ok(within(ROOT, 'package.json'));
  assert.ok(within(ROOT, 'src/app/app.routes.server.ts'));
});

test('repoFiles lists tracked files and skips the ignored ones', async () => {
  const files = await repoFiles(ROOT);
  assert.ok(Array.isArray(files));
  assert.ok(files.includes('package.json'));
  assert.ok(!files.some((f) => f.startsWith('node_modules/')));
});

test('the server serves health, reads a file, and refuses one that escapes', async () => {
  const server = start(ROOT, 0);
  await new Promise((resolveListening) => server.once('listening', resolveListening));
  const port = server.address().port;
  try {
    const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(health.ok, true);

    const escape = await fetch(`http://127.0.0.1:${port}/file?path=../package.json`);
    assert.equal(escape.status, 400);

    const ok = await fetch(`http://127.0.0.1:${port}/file?path=package.json`);
    assert.equal(ok.status, 200);
    assert.match((await ok.json()).text, /"name":/);
  } finally {
    server.close();
  }
});

test('the server writes an approved file, into a new folder, and refuses one that escapes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'code-engine-'));
  const server = start(root, 0);
  await new Promise((resolveListening) => server.once('listening', resolveListening));
  const port = server.address().port;
  const post = (path, body) =>
    fetch(`http://127.0.0.1:${port}/write?path=${encodeURIComponent(path)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  try {
    const ok = await post('src/new.ts', { content: 'export const n = 1;\n' });
    assert.equal(ok.status, 200);
    assert.equal(await readFile(join(root, 'src/new.ts'), 'utf8'), 'export const n = 1;\n');

    const escape = await post('../outside.ts', { content: 'nope' });
    assert.equal(escape.status, 400);
  } finally {
    server.close();
    await rm(root, { recursive: true, force: true });
  }
});
