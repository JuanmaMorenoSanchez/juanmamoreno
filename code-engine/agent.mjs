// The agent loop: let the model act on the repository rather than only read it.
//
// A plain chat answers once. This runs the loop — the model asks for a tool
// (list the files, read one, run the tests), we do it and hand back the result,
// and it goes again until it is done. Two hard limits make it safe to point a
// browser at over loopback:
//
//   * it never runs free-form shell — only the fixed commands in RUN_ALLOW;
//   * it never writes a file — a change comes back as a *proposal*, and the
//     existing /write endpoint applies it only once he has approved it.
//
// Zero dependencies, like the server it extends: node's fetch talks to Ollama,
// execFile runs a command, and within/repoFiles come from the server.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, stat } from 'node:fs/promises';
import { within, repoFiles } from './server.mjs';

const execFileP = promisify(execFile);

/** Where qwen listens, and which model. Not configurable beyond this machine. */
const OLLAMA = process.env.CODE_OLLAMA ?? 'http://127.0.0.1:11434';
const MODEL = process.env.CODE_MODEL ?? 'qwen2.5-coder';

/** Most steps before we stop, so a confused model cannot loop for ever. */
const MAX_STEPS = 12;
/** Longest a single command may run (a test suite), and the most output we keep. */
const RUN_TIMEOUT = 10 * 60 * 1000;
const KEEP = 6 * 1024; // last N bytes of a command's output — a huge log would bury the context
/**
 * The context window to ask Ollama for. Its 2048-token default is far too small
 * to hold a file read back plus a command's output each step, so the model would
 * silently forget the task; 16384 matches the /code chat page and fits the 8 GB
 * card. shortcut: a fixed window, raise it if the loop's context grows.
 */
const NUM_CTX = 16384;

/**
 * The only commands the agent may run, by the name it asks for.
 *
 * A fixed menu, never a string the model composed: this is the line between
 * "run the tests" and "run anything". Reads and tests only — nothing here
 * deletes, installs, or reaches the network.
 */
export const RUN_ALLOW = {
  test: ['npm', 'test'],
  lint: ['npm', 'run', 'lint'],
  build: ['npm', 'run', 'build'],
  'git status': ['git', 'status', '--short'],
  'git diff': ['git', 'diff'],
};

/** Keep only the tail of a long output, so one test log cannot bury the context. */
function tail(text) {
  const s = String(text ?? '');
  return s.length > KEEP ? `…${s.slice(-KEEP)}` : s;
}

/**
 * Run one allowed command in the repo and return its output.
 *
 * A non-zero exit is not thrown — a failing test is exactly what the agent
 * needs to read, so its output comes back the same as a passing one.
 */
export async function runAllowed(root, name) {
  const argv = RUN_ALLOW[name];
  if (!argv) {
    return {
      error: `not an allowed command: ${name}. Allowed: ${Object.keys(RUN_ALLOW).join(', ')}`,
    };
  }
  try {
    const { stdout, stderr } = await execFileP(argv[0], argv.slice(1), {
      cwd: root,
      timeout: RUN_TIMEOUT,
      maxBuffer: 8 * 1024 * 1024,
    });
    return { exit: 0, stdout: tail(stdout), stderr: tail(stderr) };
  } catch (err) {
    return {
      exit: err?.code ?? null,
      stdout: tail(err?.stdout ?? ''),
      stderr: tail(err?.stderr ?? err?.message ?? 'the command failed'),
    };
  }
}

/** The tools the model is offered, in the OpenAI/Ollama function shape. */
const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'list_files',
      description: 'List every file in the repository, as paths from its root.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read one file by its repository-relative path.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string' } },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run',
      description: `Run one allowed command and read its output. Allowed: ${Object.keys(RUN_ALLOW).join(', ')}.`,
      parameters: {
        type: 'object',
        properties: { command: { type: 'string', enum: Object.keys(RUN_ALLOW) } },
        required: ['command'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_write',
      description:
        'Propose the complete new contents of a file. It is NOT written — it is shown to the human, who approves it before it lands.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string' }, content: { type: 'string' } },
        required: ['path', 'content'],
      },
    },
  },
];

const SYSTEM = [
  'You are a coding agent working inside one git repository.',
  'Use the tools to find your way: list_files to see what is there, read_file before you change anything.',
  'You cannot write files. When you have a change, call propose_write with the whole new file;',
  'a human reviews and applies it. Run the tests or lint with run to check your reasoning.',
  'When the task is done, stop calling tools and reply with a short summary of what you changed and why.',
].join(' ');

/** Ollama's tool-calls give arguments as an object; some models give a JSON string. */
function parseArgs(args) {
  if (args && typeof args === 'object') return args;
  try {
    return JSON.parse(args ?? '{}');
  } catch {
    return {};
  }
}

/** Do one tool call and return a plain result for the model to read. */
async function dispatch(root, name, args, proposals) {
  if (name === 'list_files') {
    const files = await repoFiles(root);
    return files ? { files } : { error: 'not a git repository' };
  }
  if (name === 'read_file') {
    const abs = within(root, args.path);
    if (!abs) return { error: 'that path is outside the repository' };
    const info = await stat(abs).catch(() => null);
    if (!info || !info.isFile()) return { error: 'no such file' };
    return { path: args.path, text: await readFile(abs, 'utf8') };
  }
  if (name === 'run') return runAllowed(root, args.command);
  if (name === 'propose_write') {
    if (typeof args.content !== 'string') return { error: 'content must be a string' };
    if (!within(root, args.path)) return { error: 'that path is outside the repository' };
    proposals.set(args.path, args.content);
    return { proposed: args.path };
  }
  return { error: `unknown tool: ${name}` };
}

/** The default model call: Ollama's chat endpoint, tools and all. */
export async function ollamaChat(messages) {
  const res = await fetch(`${OLLAMA}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      messages,
      tools: TOOLS,
      stream: false,
      options: { num_ctx: NUM_CTX },
    }),
  });
  if (!res.ok) throw new Error(`the coder model answered ${res.status}`);
  return (await res.json()).message;
}

/**
 * Run the loop until the model stops asking for tools, or the step limit.
 *
 * `callModel` is injected so a test can drive it without a running model.
 * `onStep` is called with each tool step as it finishes, so the server can
 * stream progress to the page rather than make it wait for the whole loop.
 * Returns the proposals to apply (path -> whole new file), a transcript of what
 * it did, and the model's closing summary.
 */
export async function agent({ root, task, callModel = ollamaChat, maxSteps = MAX_STEPS, onStep }) {
  const messages = [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: task },
  ];
  const steps = [];
  const proposals = new Map(); // path -> content; a second write to one path wins

  for (let i = 0; i < maxSteps; i += 1) {
    const reply = await callModel(messages);
    messages.push(reply);
    const calls = reply.tool_calls ?? [];
    if (!calls.length) {
      return { final: reply.content ?? '', steps, proposals: asList(proposals) };
    }
    for (const call of calls) {
      const name = call.function?.name;
      const args = parseArgs(call.function?.arguments);
      const result = await dispatch(root, name, args, proposals);
      const step = { tool: name, args, result };
      steps.push(step);
      onStep?.(step);
      messages.push({ role: 'tool', name, content: JSON.stringify(result) });
    }
  }
  return {
    final: 'Stopped at the step limit without finishing.',
    steps,
    proposals: asList(proposals),
  };
}

function asList(proposals) {
  return [...proposals].map(([path, content]) => ({ path, content }));
}
