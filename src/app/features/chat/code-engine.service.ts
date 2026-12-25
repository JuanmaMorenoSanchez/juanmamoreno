import { Injectable, signal } from '@angular/core';

/** Where the code engine listens. Not configurable: it runs on this machine or not. */
const ENGINE = 'http://127.0.0.1:4319';

/**
 * The loopback flag Chrome wants before a public page may reach this machine,
 * the same one the atelier engine and Ollama are reached with.
 */
type LoopbackRequestInit = RequestInit & { targetAddressSpace?: 'loopback' };
const toLocal = (init: RequestInit = {}): RequestInit =>
  ({ ...init, targetAddressSpace: 'loopback' }) as LoopbackRequestInit;

/** One tool call the agent made, streamed as it happens. */
export interface AgentStep {
  tool: string;
  args: unknown;
  result: unknown;
}

/** What the agent loop returns once done: its closing summary and proposed files. */
export interface AgentResult {
  final: string;
  proposals: { path: string; content: string }[];
}

/**
 * The browser's half of the conversation with the local code engine.
 *
 * It reads the repository the engine is pointed at, so /code can put real files
 * in front of the model, and writes one back when he approves a change. Nothing
 * leaves the machine: the browser talks straight to 127.0.0.1, and the engine
 * answers only the site.
 */
@Injectable({ providedIn: 'root' })
export class CodeEngineService {
  private readonly down = signal(false);
  private readonly repoName = signal('');
  private readonly fileList = signal<readonly string[]>([]);

  /** True once an attempt to reach it has failed. */
  readonly unreachable = this.down.asReadonly();
  /** The repository's name, once it has answered. */
  readonly name = this.repoName.asReadonly();
  /** Every file in the repository, as paths from its root. */
  readonly files = this.fileList.asReadonly();

  /**
   * Asks the engine which repository it has, and every file in it.
   *
   * Never throws. "Not running" is an ordinary state — the engine is a program
   * he starts, and attaching code is optional, so the chat works without it.
   */
  async check(): Promise<void> {
    try {
      const response = await fetch(`${ENGINE}/tree`, toLocal({ cache: 'no-store' }));
      if (!response.ok) throw new Error(String(response.status));
      const body = (await response.json()) as { name?: string; files?: string[] };
      this.repoName.set(body.name ?? '');
      this.fileList.set(Array.isArray(body.files) ? body.files : []);
      this.down.set(false);
    } catch {
      this.repoName.set('');
      this.fileList.set([]);
      this.down.set(true);
    }
  }

  /** The text of one file, read fresh. Throws so the caller can say why. */
  async read(path: string): Promise<string> {
    const response = await fetch(
      `${ENGINE}/file?path=${encodeURIComponent(path)}`,
      toLocal({ cache: 'no-store' })
    );
    if (!response.ok) {
      const detail = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(detail?.error ?? `the engine answered ${response.status}`);
    }
    return ((await response.json()) as { text: string }).text;
  }

  /** Writes one file, replacing it whole. Throws so the caller can say why. */
  async write(path: string, content: string): Promise<void> {
    const response = await fetch(
      `${ENGINE}/write?path=${encodeURIComponent(path)}`,
      toLocal({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
    );
    if (!response.ok) {
      const detail = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(detail?.error ?? `the engine answered ${response.status}`);
    }
  }

  /**
   * Runs the agent loop on the engine for one task: the model reads files, runs
   * the tests and proposes changes itself over several steps. The engine streams
   * newline-delimited JSON — `onStep` fires for each tool call as it happens, so
   * the page shows progress rather than waiting minutes for the whole run — and
   * the resolved value is the closing summary and proposed writes. `abort`
   * detaches the browser; the proposed writes still land nowhere until he applies
   * one through `write`. Throws so the caller can say why.
   */
  async agent(
    task: string,
    onStep: (step: AgentStep) => void,
    abort?: AbortSignal
  ): Promise<AgentResult> {
    const response = await fetch(
      `${ENGINE}/agent`,
      toLocal({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task }),
        signal: abort,
      })
    );
    if (!response.ok || !response.body) {
      const detail = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(detail?.error ?? `the engine answered ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let result: AgentResult = { final: '', proposals: [] };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const raw = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!raw) continue;
        const event = JSON.parse(raw) as {
          step?: AgentStep;
          error?: string;
          final?: string;
          proposals?: { path: string; content: string }[];
        };
        if (event.error) throw new Error(event.error);
        else if (event.step) onStep(event.step);
        else if (event.final !== undefined)
          result = { final: event.final, proposals: event.proposals ?? [] };
      }
    }
    return result;
  }
}
