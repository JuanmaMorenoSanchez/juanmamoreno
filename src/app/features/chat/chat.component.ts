import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LocalEngineDownComponent } from '@shared/components/local-engine-down/local-engine-down.component';
import { CommandHintComponent } from '@shared/components/command-hint/command-hint.component';
import { AgentStep, CodeEngineService } from './code-engine.service';
import { ChatMessage, OllamaService } from './ollama.service';
import { DiffLine, lineDiff, ProposedWrite, proposalsFrom } from './review';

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
  'the Angular 22 portfolio site of the painter Juanma Moreno Sánchez (zoneless,',
  'signals-first, prerendered to GitHub Pages in English and Spanish), its NestJS',
  'Cloud Run backend, and its local tools. Treat every request as a concrete',
  'change to THIS repository: name the real files to edit, by path, and write code',
  "that follows the project's own conventions — never a generic framework",
  'tutorial. Prefer the smallest change that fully works. Any files given to you',
  'are the current code. When you change a file, output its COMPLETE new contents',
  "in one fenced code block whose opening fence is the file's path (for example",
  '```src/app/features/home/home.component.ts), one block per file, never',
  "abbreviated with '...' or omitting unchanged lines — the block is written to",
  'disk verbatim. For a new file use its full intended path the same way. The',
  "project's own guide follows as the source of truth about its architecture,",
  'conventions and goals.',
].join(' ');

/** How many files the list draws at once, so a big repo does not draw thousands. */
const SHOWN_LIMIT = 400;

/** Above this many lines on either side, the diff is skipped — it is O(m·n). */
const DIFF_LINE_CAP = 1500;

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

/** A file the model proposed, with its diff, waiting for him to apply or dismiss. */
interface Proposal {
  path: string;
  content: string;
  isNew: boolean;
  adds: number;
  dels: number;
  diff: DiffLine[];
  /** True when the file was too long to diff; it still writes whole. */
  tooBig: boolean;
  open: boolean;
  writing: boolean;
  applied: boolean;
  error: string | null;
}

/** One agent step as a line for the transcript: what it just did, in plain words. */
function describeStep(step: AgentStep): string {
  const where = step.args as { path?: string; command?: string };
  switch (step.tool) {
    case 'list_files':
      return '· listed the repository';
    case 'read_file':
      return `· read ${where.path ?? ''}`.trimEnd();
    case 'run':
      return `· ran ${where.command ?? ''}`.trimEnd();
    case 'propose_write':
      return `· proposed ${where.path ?? ''}`.trimEnd();
    default:
      return `· ${step.tool}`;
  }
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

  /** Changes the last reply proposed, for him to review and apply one by one. */
  protected readonly proposals = signal<Proposal[]>([]);

  /** When on, a message runs the engine's agent loop instead of a single chat. */
  protected readonly agentMode = signal(false);

  /** The files the list draws: those matching the filter, capped. */
  protected readonly shownFiles = computed(() => {
    const needle = this.fileFilter().trim().toLowerCase();
    const all = this.code.files();
    const matched = needle ? all.filter((path) => path.toLowerCase().includes(needle)) : all;
    return {
      files: matched.slice(0, SHOWN_LIMIT),
      more: Math.max(0, matched.length - SHOWN_LIMIT),
    };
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
    this.guide.set(
      this.code.unreachable() ? '' : await this.code.read('CLAUDE.md').catch(() => '')
    );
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
    this.draft.set('');
    this.failure.set(null);

    if (this.agentMode()) {
      await this.runAgent(content);
      return;
    }

    const files = [...this.selected()];
    // Read the ticked files fresh, so the model sees the code as it is now.
    const context = files.length ? await this.gather(files) : '';

    this.messages.update((all) => [
      ...all,
      {
        role: 'user',
        content,
        files: files.length ? files : undefined,
        context: context || undefined,
      },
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

    await this.review();
  }

  /**
   * Reads the file writes out of the reply just finished and diffs each against
   * the file as it is now, so a change can be seen before it is written. Needs
   * the engine; with it down a reply is still just words.
   */
  private async review(): Promise<void> {
    this.proposals.set([]);
    const last = this.messages().at(-1);
    if (this.code.unreachable() || !last || last.role !== 'assistant') return;
    const writes = proposalsFrom(last.content, new Set(this.code.files()));
    this.proposals.set(await this.buildProposals(writes));
  }

  /**
   * Diffs each proposed write against the file as it is now, so a change is seen
   * before it is written. Shared by the chat reply (parsed from its text) and the
   * agent loop (which returns the writes already structured).
   */
  private async buildProposals(writes: readonly ProposedWrite[]): Promise<Proposal[]> {
    return Promise.all(
      writes.map(async (write) => {
        const current = await this.code.read(write.path).catch(() => null);
        const before = current ?? '';
        const tooBig =
          before.split('\n').length > DIFF_LINE_CAP ||
          write.content.split('\n').length > DIFF_LINE_CAP;
        const diff = tooBig ? [] : lineDiff(before, write.content);
        return {
          path: write.path,
          content: write.content,
          isNew: current === null,
          adds: diff.filter((d) => d.sign === '+').length,
          dels: diff.filter((d) => d.sign === '-').length,
          diff,
          tooBig,
          open: false,
          writing: false,
          applied: false,
          error: null,
        } satisfies Proposal;
      })
    );
  }

  /**
   * The engine's agent loop: qwen reads files, runs the tests and proposes
   * changes itself, then answers with a summary. Its proposed writes land in the
   * same review panel as a chat reply's, applied only on his click. Each step is
   * streamed into the answer bubble as it happens, so a run that takes minutes
   * shows what it is doing rather than a bare spinner.
   */
  private async runAgent(task: string): Promise<void> {
    this.messages.update((all) => [
      ...all,
      { role: 'user', content: task },
      { role: 'assistant', content: '' },
    ]);
    this.proposals.set([]);
    this.busy.set(true);
    this.aborter = new AbortController();

    try {
      const result = await this.code.agent(
        task,
        (step) => this.appendToLast(`${describeStep(step)}\n`),
        this.aborter.signal
      );
      this.appendToLast(`\n${result.final || 'The agent finished without a summary.'}`);
      this.proposals.set(await this.buildProposals(result.proposals));
    } catch (error) {
      if (!this.aborter?.signal.aborted) {
        this.failure.set(error instanceof Error ? error.message : 'the agent did not finish');
        // Drop the blank answer so a failed turn leaves no empty bubble.
        this.messages.update((all) => (all[all.length - 1]?.content ? all : all.slice(0, -1)));
      }
    } finally {
      this.busy.set(false);
      this.aborter = null;
    }
  }

  protected toggleProposal(index: number): void {
    this.patchProposal(index, { open: !this.proposals()[index]?.open });
  }

  /** Writes one proposed file, on his click. Nothing is written without it. */
  protected async applyProposal(index: number): Promise<void> {
    const proposal = this.proposals()[index];
    if (!proposal || proposal.applied || proposal.writing) return;
    this.patchProposal(index, { writing: true, error: null });
    try {
      await this.code.write(proposal.path, proposal.content);
      this.patchProposal(index, { writing: false, applied: true });
      await this.code.check(); // a new file now joins the tree
    } catch (error) {
      const why = error instanceof Error ? error.message : 'the write failed';
      this.patchProposal(index, { writing: false, error: why });
    }
  }

  protected dismissReview(): void {
    this.proposals.set([]);
  }

  /** The sign's css class, so added and removed lines read apart in the diff. */
  protected diffClass(sign: DiffLine['sign']): string {
    return sign === '+' ? 'diff-add' : sign === '-' ? 'diff-del' : 'diff-ctx';
  }

  private patchProposal(index: number, change: Partial<Proposal>): void {
    this.proposals.update((all) =>
      all.map((proposal, at) => (at === index ? { ...proposal, ...change } : proposal))
    );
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
    this.proposals.set([]);
  }
}
