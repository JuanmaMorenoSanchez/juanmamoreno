import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LocalEngineDownComponent } from '@shared/components/local-engine-down/local-engine-down.component';
import { ChatMessage, OllamaService } from './ollama.service';

/** The one to start on where it has been pulled; the coder, since that is why it is here. */
const PREFERRED = 'qwen2.5-coder:7b';

/**
 * A chat with the models running on this machine.
 *
 * **This page does nothing without Ollama**, a local server he installs once.
 * It is not a web page that happens to be slow when a backend is down — it is a
 * front end for a program on this computer, and opened from anywhere else it can
 * only say so. Nothing typed into it leaves the machine: the browser talks
 * straight to `127.0.0.1`, the backend is never involved, and there is no log.
 *
 * Guarded, noindex and English-only like the atelier, for the same reason — it
 * is his, and useless to anyone else.
 */
@Component({
  selector: 'app-chat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LocalEngineDownComponent],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss',
})
export class ChatComponent {
  protected readonly ollama = inject(OllamaService);

  protected readonly messages = signal<ChatMessage[]>([]);
  protected readonly draft = signal('');
  protected readonly model = signal('');
  protected readonly busy = signal(false);
  protected readonly failure = signal<string | null>(null);

  /** The exact command that starts Ollama, for when it is not answering. */
  protected readonly startCommand = 'ollama serve';

  /** The reply in flight, so Stop can cancel the stream. */
  private aborter: AbortController | null = null;

  protected readonly ready = computed(
    () => !this.busy() && this.draft().trim().length > 0 && this.model().length > 0
  );

  constructor() {
    void this.wake();
  }

  /** Asks Ollama what it has and picks a model to start on. */
  private async wake(): Promise<void> {
    await this.ollama.check();
    const have = this.ollama.models();
    this.model.set(have.includes(PREFERRED) ? PREFERRED : (have[0] ?? ''));
  }

  /** Looks again, for when Ollama was started after the page was opened. */
  protected async retry(): Promise<void> {
    await this.wake();
  }

  /** Enter sends; Shift+Enter is a newline, as every chat box behaves. */
  protected key(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void this.send();
    }
  }

  protected async send(): Promise<void> {
    if (!this.ready()) return;
    const content = this.draft().trim();
    this.draft.set('');
    this.failure.set(null);
    // The user turn, and an empty assistant turn the stream fills in.
    this.messages.update((all) => [
      ...all,
      { role: 'user', content },
      { role: 'assistant', content: '' },
    ]);
    this.busy.set(true);
    this.aborter = new AbortController();

    try {
      await this.ollama.chat(
        this.model(),
        // Everything but the empty answer we just pushed to fill.
        this.messages().slice(0, -1),
        (text) => this.appendToLast(text),
        this.aborter.signal
      );
    } catch (error) {
      if (!this.aborter?.signal.aborted) {
        this.failure.set(error instanceof Error ? error.message : 'Ollama did not answer');
        // Drop the blank answer so a failed turn leaves no empty bubble.
        this.messages.update((all) =>
          all[all.length - 1]?.content ? all : all.slice(0, -1)
        );
      }
    } finally {
      this.busy.set(false);
      this.aborter = null;
    }
  }

  private appendToLast(text: string): void {
    this.messages.update((all) => {
      const last = all[all.length - 1];
      if (!last || last.role !== 'assistant') return all;
      return [...all.slice(0, -1), { ...last, content: last.content + text }];
    });
  }

  protected stop(): void {
    this.aborter?.abort();
  }

  protected clear(): void {
    this.messages.set([]);
    this.failure.set(null);
  }
}
