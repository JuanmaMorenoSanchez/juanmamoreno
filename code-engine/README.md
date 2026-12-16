# code-engine

A small local server that lets the `/code` page read the repository it is
pointed at, so the chat can put real code in front of the model, and write one
file back when he approves a change: list the files, read one, write one. It can
also run an **agent** over the repo — the model finds its own way, runs the
tests, and proposes changes for approval (see `/agent`).

It is the sibling of `atelier-engine/` — a front end on the site, a program on
this machine — and holds to the same promise: **nothing it serves leaves the
machine.** It listens on loopback (`127.0.0.1`) and answers only the site's own
origins.

**Zero dependencies.** Node's own `http`, `fs` and `child_process` are all it
uses, so there is nothing to install.

## Run it

From the repository you want to work on:

```
node <path-to>/code-engine/server.mjs .
```

or name the repository explicitly (the argument, else the current directory):

```
node code-engine/server.mjs C:\Users\User\Projects\juanmamoreno-backend
```

It prints the port (`4319` by default, or `CODE_ENGINE_PORT`) and the repo root.
Then open `/code` on the site; the Repo panel finds it.

## What it serves

| Route | Answer |
|---|---|
| `GET /health` | `{ ok, root, name }` — that it is up, and which repo |
| `GET /tree` | `{ files }` — every path, via `git ls-files` (so ignored files never appear) |
| `GET /file?path=<rel>` | `{ path, text }` — one file, refused if it escapes the repo or is over 512 KB |
| `POST /write?path=<rel>` | `{ ok, path }` — writes the body's `{ content }` to that file (a new folder is made if needed), refused if it escapes the repo or is over 512 KB |
| `POST /agent` | `{ steps, proposals, final }` — runs the agent loop on the body's `{ task }` (see below) |

## The agent

`POST /agent` with `{ "task": "…" }` runs a loop against the local coder model
(qwen on Ollama): the model lists files, reads them, runs an allowed command,
and proposes changes, until it is done. It answers with every step it took, the
model's closing summary, and its `proposals` — `{ path, content }` for each file
it would change.

Two hard limits make it safe to reach from a browser over loopback:

- **It never writes.** A change is a *proposal*; `/write` applies it only once he
  has approved it. So `/agent` cannot change a file on its own.
- **It never runs free-form shell** — only this fixed menu, by name:
  `test` (`npm test`), `lint` (`npm run lint`), `build` (`npm run build`),
  `git status`, `git diff`. Reads and tests only; nothing deletes, installs, or
  reaches the network. (The menu assumes an npm repo; `RUN_ALLOW` in
  `agent.mjs` is where to add a command.)

`CODE_OLLAMA` (default `http://127.0.0.1:11434`) and `CODE_MODEL` (default
`qwen2.5-coder`) point it at the model. Try it from the shell:

```
curl -s http://127.0.0.1:4319/agent -H 'Content-Type: application/json' \
  -d '{"task":"what does within() guard against, and is it tested?"}'
```

## Test

```
node --test code-engine/engine.test.mjs
```
