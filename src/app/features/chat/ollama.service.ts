import { Injectable, signal } from '@angular/core';

/** Where Ollama listens. Not configurable: it runs on this machine or not at all. */
const OLLAMA = 'http://127.0.0.1:11434';

/**
 * Chrome gates a page served from the internet reaching this machine, and has
 * done since Chromium 142. The annotation is what the preflight looks for; the
 * permission prompt does the rest, once per origin. The atelier's engine
 * service carries the same flag for the same reason — see it for the long note
 * on why `loopback` and not `local`.
 *
 * Not in `RequestInit` yet, hence the cast rather than a lie about the type.
 */
type LoopbackRequestInit = RequestInit & { targetAddressSpace?: 'loopback' };

const toLocal = (init: RequestInit = {}): RequestInit =>
  ({ ...init, targetAddressSpace: 'loopback' }) as LoopbackRequestInit;

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * The context window to ask Ollama for. Its default is 2048 tokens — too small
 * to hold the project guide, the repository's file list and a conversation at
 * once, and a model that cannot see its instructions answers as if it had none.
 * 16384 fits the guide (~3k tokens) and the whole file tree (~9k) with room for
 * the conversation. It is near the ceiling of the 8 GB card: if generation
 * slows, layers are spilling to the CPU and this is the first thing to trim.
 *
 * shortcut: a fixed window, raise it (or make it chosen) if the context grows.
 */
const NUM_CTX = 16384;

/**
 * The browser's half of a conversation with the local Ollama.
 *
 * Plain `fetch` rather than `HttpClient`, for one reason: the request has to
 * carry `targetAddressSpace`, which Angular's client has no way to set. Nothing
 * said here leaves this machine — the page is a front end for a program on his
 * computer, and opened from anywhere Ollama is not running it can only say so.
 */
@Injectable({ providedIn: 'root' })
export class OllamaService {
  private readonly down = signal(false);
  private readonly names = signal<string[]>([]);

  /** True once an attempt to reach it has failed. */
  readonly unreachable = this.down.asReadonly();
  /** The models Ollama has pulled, by name. */
  readonly models = this.names.asReadonly();

  /**
   * Asks Ollama what it has, and whether it is there at all.
   *
   * Never throws. "Not running" is an ordinary state of this page, not an
   * error — Ollama is a program on this machine, and the page may be open on a
   * machine that is not his at all.
   */
  async check(): Promise<void> {
    try {
      const response = await fetch(`${OLLAMA}/api/tags`, toLocal({ cache: 'no-store' }));
      if (!response.ok) throw new Error(String(response.status));
      const body = (await response.json()) as { models?: { name: string }[] };
      this.names.set((body.models ?? []).map((one) => one.name).sort());
      this.down.set(false);
    } catch {
      // A refused connection and a refused permission both arrive as the same
      // TypeError, so the page says both rather than guessing at one.
      this.names.set([]);
      this.down.set(true);
    }
  }

  /**
   * Streams one reply, token by token, to `onToken`.
   *
   * Streamed rather than waited for: a coder model is seconds to its first word
   * and longer to its last, and a chat that sits blank until the whole answer
   * lands reads as hung. Ollama returns one JSON object per line (NDJSON) with
   * stream on; a token can be split across two network chunks, so the tail of
   * each read is held back until its newline arrives. Throws, so the page can
   * say why. `abort` cancels it mid-stream for the Stop button.
   */
  async chat(
    model: string,
    messages: ChatMessage[],
    onToken: (text: string) => void,
    abort?: AbortSignal
  ): Promise<void> {
    const response = await fetch(
      `${OLLAMA}/api/chat`,
      toLocal({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, stream: true, options: { num_ctx: NUM_CTX } }),
        signal: abort,
      })
    );
    if (!response.ok || !response.body) {
      throw new Error(`Ollama answered ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      // The last piece has no newline yet; it is the start of the next line.
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const chunk = JSON.parse(line) as { message?: { content?: string } };
        if (chunk.message?.content) onToken(chunk.message.content);
      }
    }
  }
}
