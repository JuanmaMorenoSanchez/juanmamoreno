// Run with: node --test code-engine/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { within, repoFiles, start } from './server.mjs';
import { agent, ollamaChat, runAllowed } from './agent.mjs';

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

test('runAllowed runs a command from the menu and refuses anything else', async () => {
  // The line between "run the tests" and "run anything": only the fixed menu.
  assert.ok((await runAllowed(ROOT, 'rm -rf /')).error);
  assert.ok((await runAllowed(ROOT, 'npm install axios')).error);
  const ok = await runAllowed(ROOT, 'git status');
  assert.equal(ok.exit, 0);
  assert.equal(typeof ok.stdout, 'string');
});

test('the agent loops over tools, proposes a write without applying it, and stops', async () => {
  const root = await mkdtemp(join(tmpdir(), 'code-engine-agent-'));
  await writeFile(join(root, 'a.txt'), 'hello\n');
  let call = 0;
  // A scripted model: first it reads and proposes, then it finishes.
  const callModel = async () => {
    call += 1;
    if (call === 1) {
      return {
        role: 'assistant',
        content: '',
        tool_calls: [
          { function: { name: 'read_file', arguments: { path: 'a.txt' } } },
          {
            function: {
              name: 'propose_write',
              arguments: { path: 'a.txt', content: 'hello world\n' },
            },
          },
        ],
      };
    }
    return { role: 'assistant', content: 'Done: proposed a.txt.' };
  };
  try {
    const result = await agent({ root, task: 'make it say hello world', callModel });

    assert.equal(result.final, 'Done: proposed a.txt.');
    assert.deepEqual(result.proposals, [{ path: 'a.txt', content: 'hello world\n' }]);
    assert.ok(result.steps.some((s) => s.tool === 'read_file' && s.result.text === 'hello\n'));
    // The whole point: proposed, not applied. The file on disk is untouched.
    assert.equal(await readFile(join(root, 'a.txt'), 'utf8'), 'hello\n');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('ollamaChat asks for a context window big enough to hold the loop', async () => {
  // Regression guard: Ollama's 2048-token default is too small to hold a file
  // read plus a command's output, so the model silently forgets the task.
  const realFetch = globalThis.fetch;
  let sentBody;
  globalThis.fetch = async (_url, init) => {
    sentBody = JSON.parse(init.body);
    return { ok: true, json: async () => ({ message: { role: 'assistant', content: 'ok' } }) };
  };
  try {
    await ollamaChat([{ role: 'user', content: 'hi' }]);
    assert.equal(sentBody.options.num_ctx, 16384);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('the agent stops at the step limit rather than looping for ever', async () => {
  const callModel = async () => ({
    role: 'assistant',
    content: '',
    tool_calls: [{ function: { name: 'list_files', arguments: {} } }],
  });
  const result = await agent({ root: ROOT, task: 'loop', callModel, maxSteps: 3 });

  assert.match(result.final, /step limit/i);
  assert.equal(result.steps.length, 3);
});
