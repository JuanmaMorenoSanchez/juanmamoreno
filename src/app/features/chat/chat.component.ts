import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LocalEngineDownComponent } from '@shared/components/local-engine-down/local-engine-down.component';
import { CommandHintComponent } from '@shared/components/command-hint/command-hint.component';
import { CodeEngineService } from './code-engine.service';
import { ChatMessage, OllamaService } from './ollama.service';

/** The one to start on where it has been pulled; the coder, since that is why it is here. */
const PREFERRED = 'qwen2.5-coder:7b';

/**
 * What the model is told it is, before anything is asked of it.
 *
 * Without this it answers as a general assistant — a generic framework tutorial
 * where he wanted a change to this site. The identity is spelled out here so it
 * holds even with the code engine down; the engine, when up, appends the whole
 * `CLAUDE.md` after it, which is the real detail.
 */
const ROLE = [
  'You are a coding assistant working directly on the "juanmamoreno" codebase —',
  "the Angular 22 portfolio site of the painter Juanma Moreno Sánchez (zoneless,",
  'signals-first, prerendered to GitHub Pages in English and Spanish), its NestJS',
  'Cloud Run backend, and its local tools. Treat every request as a concrete',
  'change to THIS repository: name the real files to edit, by path, and write code',
  "that follows the project's own conventions — never a generic framework",
  'tutorial. Prefer the smallest change that fully works. Any files given to you',
  "are the current code. The project's own guide follows as the source of truth",
  'about its architecture, conventions and goals.',
].join(' ');

/** How many files the list draws at once, so a big repo does not draw thousands. */
const SHOWN_LIMIT = 400;

/** One turn as the page holds it: what is shown, plus the file context behind it. */
interface Turn {
  role: 'user' | 'assistant';
  /** The words shown in the transcript. */
  content: string;
  /** Files attached to this turn, for the badge under it. */
  files?: readonly string[];
  /** The file contents prepended to `content` when the model is asked. Not shown. */
  context?: string;
}

/**
 * A chat with the models running on this machine, aware of his code.
 *
 * **It needs Ollama** for the model, and **optionally the code engine** for the
 * files: with the engine running, files from the repository can be ticked and
 * their contents go to the model as context. Both are programs on this computer,
 * reached on loopback, and nothing typed or read leaves the machine.
 *
 * Guarded, noindex and English-only like the atelier, for the same reason — it
 * is his, and useless to anyone else.
 */
@Component({
  selector: 'app-chat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LocalEngineDownComponent, CommandHintComponent],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss',
})
export class ChatComponent {
  protected readonly ollama = inject(OllamaService);
  protected readonly code = inject(CodeEngineService);

  protected readonly messages = signal<Turn[]>([]);
  /** The project guide (CLAUDE.md), read from the engine so the model knows the project. */
  private readonly guide = signal('');
  /** Whether the model is being given the project guide, shown so he can trust it. */
  protected readonly guided = computed(() => this.guide().length > 0);
  protected readonly draft = signal('');
  protected readonly model = signal('');
  protected readonly busy = signal(false);
  protected readonly failure = signal<string | null>(null);

  /** The exact command that starts Ollama, for when it is not answering. */
  protected readonly startCommand = 'ollama serve';
  /** The command that starts the code engine, pointed at this repository. */
  protected readonly codeCommand = [
    String.raw`cd C:\Users\User\Projects\juanmamoreno`,
    String.raw`node code-engine\server.mjs .`,
  ].join('\n');

  /** Whether the file list is open. */
  protected readonly repoOpen = signal(false);
  /** The filter typed over the file list. */
  protected readonly fileFilter = signal('');
  /** Which files are ticked to go to the model, by path. */
  protected readonly selected = signal<ReadonlySet<string>>(new Set());

  /** The files the list draws: those matching the filter, capped. */
  protected readonly shownFiles = computed(() => {
    const needle = this.fileFilter().trim().toLowerCase();
    const all = this.code.files();
    const matched = needle ? all.filter((path) => path.toLowerCase().includes(needle)) : all;
    return { files: matched.slice(0, SHOWN_LIMIT), more: Math.max(0, matched.length - SHOWN_LIMIT) };
  });

  protected readonly selectedCount = computed(() => this.selected().size);

  /** The reply in flight, so Stop can cancel the stream. */
  private aborter: AbortController | null = null;

  protected readonly ready = computed(
    () => !this.busy() && this.draft().trim().length > 0 && this.model().length > 0
  );

  constructor() {
    void this.wake();
  }

  /** Asks Ollama and the code engine what they have, and picks a model. */
  private async wake(): Promise<void> {
    await Promise.all([this.ollama.check(), this.code.check()]);
    const have = this.ollama.models();
    this.model.set(have.includes(PREFERRED) ? PREFERRED : (have[0] ?? ''));
    await this.loadGuide();
  }

  /**
   * Reads the project guide from the engine, so the model is told about the
   * project. Only the engine knows the files; with it down there is no guide and
   * the model runs on the role alone.
   */
  private async loadGuide(): Promise<void> {
    this.guide.set(this.code.unreachable() ? '' : await this.code.read('CLAUDE.md').catch(() => ''));
  }

  /** Looks again, for when Ollama was started after the page was opened. */
  protected async retry(): Promise<void> {
    await this.wake();
  }

  /** Looks for the code engine again, without disturbing the chat. */
  protected async retryCode(): Promise<void> {
    await this.code.check();
    await this.loadGuide();
  }

  protected toggleRepo(): void {
    this.repoOpen.update((open) => !open);
  }

  protected isSelected(path: string): boolean {
    return this.selected().has(path);
  }

  protected toggleFile(path: string): void {
    this.selected.update((all) => {
      const next = new Set(all);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  protected clearSelection(): void {
    this.selected.set(new Set());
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
    const files = [...this.selected()];
    this.draft.set('');
    this.failure.set(null);

    // Read the ticked files fresh, so the model sees the code as it is now.
    const context = files.length ? await this.gather(files) : '';

    this.messages.update((all) => [
      ...all,
      { role: 'user', content, files: files.length ? files : undefined, context: context || undefined },
      { role: 'assistant', content: '' },
    ]);
    this.busy.set(true);
    this.aborter = new AbortController();

    try {
      await this.ollama.chat(
        this.model(),
        this.forModel(),
        (text) => this.appendToLast(text),
        this.aborter.signal
      );
    } catch (error) {
      if (!this.aborter?.signal.aborted) {
        this.failure.set(error instanceof Error ? error.message : 'Ollama did not answer');
        // Drop the blank answer so a failed turn leaves no empty bubble.
        this.messages.update((all) => (all[all.length - 1]?.content ? all : all.slice(0, -1)));
      }
    } finally {
      this.busy.set(false);
      this.aborter = null;
    }
  }

  /**
   * The conversation as the model gets it: the project framing first, then each
   * turn's hidden file context in front of its words. Everything but the empty
   * answer we just pushed to fill.
   */
  private forModel(): ChatMessage[] {
    const files = this.code.files();
    const parts = [ROLE];
    if (this.guide()) parts.push(`--- CLAUDE.md ---\n${this.guide()}`);
    // The whole file list, so the model knows where everything lives and can name
    // the real file to change without being handed it first.
    if (files.length) parts.push(`--- Every file in the repository ---\n${files.join('\n')}`);
    return [
      { role: 'system', content: parts.join('\n\n') },
      ...this.messages()
        .slice(0, -1)
        .map((turn) => ({ role: turn.role, content: (turn.context ?? '') + turn.content })),
    ];
  }

  /**
   * The ticked files, read now, as one block to put before the question.
   *
   * Read fresh every send rather than cached: this is a coding tool, and a file
   * he edited between two questions must reach the model changed. A file that
   * cannot be read is left out and said, rather than failing the whole message.
   */
  private async gather(files: string[]): Promise<string> {
    const read = await Promise.allSettled(files.map((path) => this.code.read(path)));
    const blocks: string[] = [];
    const missed: string[] = [];
    read.forEach((result, at) => {
      if (result.status === 'fulfilled') blocks.push(`=== ${files[at]} ===\n${result.value}`);
      else missed.push(files[at]);
    });
    if (missed.length) this.failure.set(`Could not read: ${missed.join(', ')}`);
    if (!blocks.length) return '';
    return `Files from my repository, as they are now. Treat them as the current code:\n\n${blocks.join('\n\n')}\n\n`;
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
