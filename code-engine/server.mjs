// The code engine: a small local server that lets /code read the repository it
// is pointed at — list the files, read one, and write one back when he approves
// a change — so the chat can put real code in front of the model and apply its
// edits. Nothing it serves leaves this machine; it listens on loopback and
// answers only the site's own origins.
//
// Zero dependencies on purpose: node's own http, fs and child_process are all it
// needs, so there is nothing to install and nothing to keep up to date.
//
// Run it from the repository you want to work on, or name that repository:
//   node code-engine/server.mjs <path-to-repo>     (defaults to the cwd)

import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { resolve, sep, isAbsolute, basename, dirname } from 'node:path';
import { agent } from './agent.mjs';

const execFileP = promisify(execFile);

const PORT = Number(process.env.CODE_ENGINE_PORT ?? 4319);

/** The site's own origins, and the dev server. Nothing else may ask. */
const ALLOWED = new Set([
  'https://juanmamoreno.com',
  'https://www.juanmamoreno.com',
  'http://127.0.0.1:4201',
  'http://localhost:4201',
]);

/** Biggest file worth handing to a model's context in one go. */
const MAX_FILE_BYTES = 512 * 1024;

/**
 * Resolve a requested path inside `root`, or null if it would escape.
 *
 * The one security-critical line here: a path from the browser must not read
 * `../../etc/passwd` or an absolute path elsewhere on the disk. Pure, so the
 * test can hammer it without a server.
 */
export function within(root, relPath) {
  if (typeof relPath !== 'string' || !relPath) return null;
  if (isAbsolute(relPath) || relPath.includes('\0')) return null;
  const abs = resolve(root, relPath);
  if (abs !== root && !abs.startsWith(root + sep)) return null;
  return abs;
}

/**
 * Every file in the repo, as paths relative to its root.
 *
 * Through `git ls-files`, which already knows what is ignored — so node_modules,
 * dist and the rest never appear, with no rules to keep in step here. `--others`
 * adds files not yet committed; `--exclude-standard` keeps the ignored ones out.
 * Null when `root` is not a git repository (or git is missing).
 */
export async function repoFiles(root) {
  try {
    const { stdout } = await execFileP(
      'git',
      ['-C', root, 'ls-files', '--cached', '--others', '--exclude-standard'],
      { maxBuffer: 32 * 1024 * 1024 }
    );
    return [
      ...new Set(
        stdout
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
      ),
    ].sort();
  } catch {
    return null;
  }
}

function setCors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  // Chrome's loopback preflight looks for this when a public page reaches a
  // private address, alongside the page's own targetAddressSpace hint.
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

/** Collect a request body, refusing one larger than a file we'd serve. */
function readBody(req) {
  return new Promise((resolveBody, reject) => {
    let data = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_FILE_BYTES + 4096) {
        reject(new Error('that file is too big'));
        req.destroy();
      } else data += chunk;
    });
    req.on('end', () => resolveBody(data));
    req.on('error', reject);
  });
}

/** The request handler, bound to one repository root. Exported for the test. */
export function handlerFor(root) {
  return async (req, res) => {
    setCors(req, res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    try {
      if (url.pathname === '/health') {
        return json(res, 200, { ok: true, root, name: basename(root) });
      }

      if (url.pathname === '/tree') {
        const files = await repoFiles(root);
        if (!files) return json(res, 409, { error: `${root} is not a git repository` });
        return json(res, 200, { root, name: basename(root), files });
      }

      if (url.pathname === '/file') {
        const rel = url.searchParams.get('path') ?? '';
        const abs = within(root, rel);
        if (!abs) return json(res, 400, { error: 'that path is outside the repository' });
        const info = await stat(abs).catch(() => null);
        if (!info || !info.isFile()) return json(res, 404, { error: 'no such file' });
        if (info.size > MAX_FILE_BYTES) return json(res, 413, { error: 'that file is too big' });
        return json(res, 200, { path: rel, text: await readFile(abs, 'utf8') });
      }

      if (url.pathname === '/write' && req.method === 'POST') {
        const rel = url.searchParams.get('path') ?? '';
        const abs = within(root, rel);
        if (!abs) return json(res, 400, { error: 'that path is outside the repository' });
        let content;
        try {
          content = JSON.parse(await readBody(req)).content;
        } catch {
          return json(res, 400, { error: 'send JSON { content } no larger than a served file' });
        }
        if (typeof content !== 'string')
          return json(res, 400, { error: 'content must be a string' });
        await mkdir(dirname(abs), { recursive: true }); // a new file may need a new folder
        await writeFile(abs, content, 'utf8');
        return json(res, 200, { ok: true, path: rel });
      }

      if (url.pathname === '/agent' && req.method === 'POST') {
        let task;
        try {
          task = JSON.parse(await readBody(req)).task;
        } catch {
          return json(res, 400, { error: 'send JSON { task }' });
        }
        if (typeof task !== 'string' || !task.trim()) {
          return json(res, 400, { error: 'task must be a non-empty string' });
        }
        // Stream the loop as newline-delimited JSON: one {step} per tool call as
        // it happens — so the page shows progress instead of waiting minutes for
        // the whole run — then a closing {final, proposals}. Writes come back as
        // proposals, applied only when he approves one through /write.
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
        const line = (obj) => res.write(JSON.stringify(obj) + '\n');
        try {
          const result = await agent({ root, task, onStep: (step) => line({ step }) });
          line({ final: result.final, proposals: result.proposals });
        } catch (err) {
          line({ error: String(err?.message ?? err) });
        }
        res.end();
        return;
      }

      return json(res, 404, { error: 'unknown endpoint' });
    } catch (err) {
      return json(res, 500, { error: String(err?.message ?? err) });
    }
  };
}

/** Starts the server on loopback. Returns it, so a test can close it. */
export function start(root = resolve(process.argv[2] ?? process.cwd()), port = PORT) {
  const server = createServer(handlerFor(root));
  server.listen(port, '127.0.0.1', () => {
    console.log(`code-engine on http://127.0.0.1:${port}\n  repo: ${root}`);
  });
  return server;
}

// Only listen when run directly, so importing it for a test does not open a port.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start();
}
