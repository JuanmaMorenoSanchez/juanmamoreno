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
}
