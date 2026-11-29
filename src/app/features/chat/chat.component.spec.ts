import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, type WritableSignal } from '@angular/core';
import testProviders from '../../../test-providers';
import { ChatComponent } from './chat.component';
import { ChatMessage, OllamaService } from './ollama.service';

/** A stand-in Ollama the page can drive without a machine behind it. */
class FakeOllama {
  readonly unreachable = signal(false);
  readonly models = signal<string[]>(['llama3:8b', 'qwen2.5-coder:7b']);
  check = vi.fn(async () => undefined);
  chat = vi.fn(async (_model: string, _messages: ChatMessage[], onToken: (t: string) => void) => {
    onToken('Hi ');
    onToken('there');
  });
}

/** The protected surface the tests drive, without reaching for `any`. */
interface ChatInternals {
  ready(): boolean;
  draft: WritableSignal<string>;
  model(): string;
  messages(): ChatMessage[];
  send(): Promise<void>;
}

function make(fake: FakeOllama): ComponentFixture<ChatComponent> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [ChatComponent],
    providers: [...testProviders, { provide: OllamaService, useValue: fake }],
  });
  const fixture = TestBed.createComponent(ChatComponent);
  fixture.detectChanges();
  return fixture;
}

const inner = (fixture: ComponentFixture<ChatComponent>): ChatInternals =>
  fixture.componentInstance as unknown as ChatInternals;

// Let the constructor's `wake()` settle — it awaits check() before it picks a
// model — so the tests see the state the page has once Ollama has answered.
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
    expect(el.textContent).toContain('Ollama isn’t answering on this machine.');
    // The exact command to paste, like the atelier prints for its engine.
    expect(el.querySelector('.command-hint')?.textContent).toBe('ollama serve');
  });
});
