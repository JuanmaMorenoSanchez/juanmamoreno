import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, type WritableSignal } from '@angular/core';
import testProviders from '../../../test-providers';
import { ChatComponent } from './chat.component';
import { CodeEngineService } from './code-engine.service';
import { ChatMessage, OllamaService } from './ollama.service';

/** A stand-in Ollama the page can drive without a machine behind it. */
class FakeOllama {
  readonly unreachable = signal(false);
  readonly models = signal<string[]>(['llama3:8b', 'qwen2.5-coder:7b']);
  /** What the last chat was asked with, so a test can see the file context. */
  lastSent: ChatMessage[] = [];
  check = vi.fn(async () => undefined);
  chat = vi.fn(async (_model: string, messages: ChatMessage[], onToken: (t: string) => void) => {
    this.lastSent = messages;
    onToken('Hi ');
    onToken('there');
  });
}

/** A stand-in code engine. Down by default, as it is until he starts it. */
class FakeCodeEngine {
  readonly unreachable = signal(true);
  readonly name = signal('');
  readonly files = signal<readonly string[]>([]);
  check = vi.fn(async () => undefined);
  read = vi.fn(async (path: string) => `contents of ${path}`);
  write = vi.fn(async () => undefined);
  agent = vi.fn(
    async (
      _task: string,
      onStep: (s: { tool: string; args: unknown; result: unknown }) => void
    ) => {
      onStep({ tool: 'read_file', args: { path: 'src/a.ts' }, result: {} });
      return {
        final: 'Proposed src/a.ts.',
        proposals: [{ path: 'src/a.ts', content: 'export const a = 2;\n' }],
      };
    }
  );
}

/** The protected surface the tests drive, without reaching for `any`. */
interface ChatInternals {
  ready(): boolean;
  draft: WritableSignal<string>;
  model(): string;
  messages(): { role: string; content: string; files?: readonly string[] }[];
  toggleFile(path: string): void;
  send(): Promise<void>;
  proposals(): { path: string; content: string; applied: boolean }[];
  applyProposal(index: number): Promise<void>;
  agentMode: WritableSignal<boolean>;
}

function make(ollama: FakeOllama, code = new FakeCodeEngine()): ComponentFixture<ChatComponent> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [ChatComponent],
    providers: [
      ...testProviders,
      { provide: OllamaService, useValue: ollama },
      { provide: CodeEngineService, useValue: code },
    ],
  });
  const fixture = TestBed.createComponent(ChatComponent);
  fixture.detectChanges();
  return fixture;
}

const inner = (fixture: ComponentFixture<ChatComponent>): ChatInternals =>
  fixture.componentInstance as unknown as ChatInternals;

// Let the constructor's wake() settle — it awaits the engines before it picks a
// model — so the tests see the state the page has once they have answered.
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('ChatComponent', () => {
  it('starts on the coder model when it has been pulled', async () => {
    const comp = inner(make(new FakeOllama()));
    await tick();
    expect(comp.model()).toBe('qwen2.5-coder:7b');
  });

  it('cannot send an empty message', () => {
    const comp = inner(make(new FakeOllama()));
    expect(comp.ready()).toBe(false);
  });

  it('sends the message and streams the reply into one answer turn', async () => {
    const comp = inner(make(new FakeOllama()));
    await tick();
    comp.draft.set('hello');
    await comp.send();

    const turns = comp.messages();
    expect(turns.map((t) => t.role)).toEqual(['user', 'assistant']);
    expect(turns[0].content).toBe('hello');
    expect(turns[1].content).toBe('Hi there');
  });

  it('shows the not-running panel, with the command to start Ollama, when unreachable', () => {
    const fake = new FakeOllama();
    fake.unreachable.set(true);
    const fixture = make(fake);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Ollama is not answering');
    expect(el.querySelector('.command-hint')?.textContent).toBe('ollama serve');
  });

  it('shows how to start the code engine when it is not running', () => {
    const fixture = make(new FakeOllama()); // code engine down by default
    const command = (fixture.nativeElement as HTMLElement).querySelector('.command-hint');
    expect(command?.textContent).toContain('server.mjs');
  });

  it('attaches a ticked file’s contents to the message the model is asked', async () => {
    const ollama = new FakeOllama();
    const code = new FakeCodeEngine();
    code.unreachable.set(false);
    code.name.set('juanmamoreno');
    code.files.set(['src/a.ts']);

    const comp = inner(make(ollama, code));
    await tick();
    comp.toggleFile('src/a.ts');
    comp.draft.set('explain this');
    await comp.send();

    // The transcript shows his words and names the file; the model gets both.
    expect(comp.messages()[0].files).toEqual(['src/a.ts']);
    const sentToModel = ollama.lastSent.at(-1)?.content ?? '';
    expect(sentToModel).toContain('contents of src/a.ts');
    expect(sentToModel).toContain('explain this');
  });

  it('tells the model it is working on this project, and hands it the guide and the file list', async () => {
    const ollama = new FakeOllama();
    const code = new FakeCodeEngine();
    code.unreachable.set(false); // engine up, so the guide (CLAUDE.md) is read
    code.files.set(['src/app/shared/components/top-menu/top-menu.component.html']);

    const comp = inner(make(ollama, code));
    await tick();
    comp.draft.set('hi');
    await comp.send();

    const system = ollama.lastSent[0];
    expect(system?.role).toBe('system');
    expect(system?.content ?? '').toContain('juanmamoreno');
    expect(system?.content ?? '').toContain('contents of CLAUDE.md');
    expect(system?.content ?? '').toContain('top-menu.component.html');
  });

  it('turns a path-tagged reply into a proposal, and writes it only on apply', async () => {
    const ollama = new FakeOllama();
    ollama.chat = vi.fn(async (_model, messages, onToken) => {
      ollama.lastSent = messages;
      onToken('Done.\n```src/a.ts\n');
      onToken('export const a = 2;\n```');
    });
    const code = new FakeCodeEngine();
    code.unreachable.set(false);
    code.files.set(['src/a.ts']);

    const comp = inner(make(ollama, code));
    await tick();
    comp.draft.set('bump a to 2');
    await comp.send();

    // Parsed, diffed, shown — but nothing is written yet.
    expect(comp.proposals().map((p) => p.path)).toEqual(['src/a.ts']);
    expect(code.write).not.toHaveBeenCalled();

    await comp.applyProposal(0);
    expect(code.write).toHaveBeenCalledWith('src/a.ts', 'export const a = 2;');
    expect(comp.proposals()[0].applied).toBe(true);
  });

  it('in agent mode runs the engine loop and shows its proposals, not a chat', async () => {
    const ollama = new FakeOllama();
    const code = new FakeCodeEngine();
    code.unreachable.set(false);
    code.read = vi.fn(async () => 'export const a = 1;\n'); // current file, to diff against

    const comp = inner(make(ollama, code));
    await tick();
    comp.agentMode.set(true);
    comp.draft.set('bump a to 2');
    await comp.send();

    // The engine loop ran; the browser's single-shot chat did not.
    expect(code.agent).toHaveBeenCalledWith('bump a to 2', expect.any(Function), expect.anything());
    expect(ollama.chat).not.toHaveBeenCalled();

    const turns = comp.messages();
    expect(turns.map((t) => t.role)).toEqual(['user', 'assistant']);
    // The streamed step and the closing summary both land in the answer bubble.
    expect(turns[1].content).toContain('· read src/a.ts');
    expect(turns[1].content).toContain('Proposed src/a.ts.');

    // Its proposed write lands in the same review panel, unwritten until applied.
    expect(comp.proposals().map((p) => p.path)).toEqual(['src/a.ts']);
    expect(code.write).not.toHaveBeenCalled();
  });

  it('still frames the model with the engine down, on the role alone', async () => {
    const ollama = new FakeOllama(); // code engine down by default, so no guide
    const comp = inner(make(ollama));
    await tick();
    comp.draft.set('hi');
    await comp.send();

    const system = ollama.lastSent[0];
    expect(system?.role).toBe('system');
    expect(system?.content ?? '').toContain('juanmamoreno');
    expect(system?.content ?? '').not.toContain('CLAUDE.md');
  });
});
