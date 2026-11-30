# code-engine

A small local server that lets the `/code` page read the repository it is
pointed at, so the chat can put real code in front of the model, and write one
file back when he approves a change: list the files, read one, write one.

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

## Test

```
node --test code-engine/engine.test.mjs
```
