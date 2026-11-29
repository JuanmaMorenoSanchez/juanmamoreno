import { ChatMessage, OllamaService } from './ollama.service';

/** A streamed response whose bytes arrive in the chunks given, as Ollama's do. */
const streamed = (chunks: string[]): Response =>
  ({
    ok: true,
    status: 200,
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        const encoder = new TextEncoder();
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }),
  }) as unknown as Response;

describe('OllamaService', () => {
  let service: OllamaService;

  beforeEach(() => {
    service = new OllamaService();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('lists the models it has, sorted, and is reachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ models: [{ name: 'qwen2.5-coder:7b' }, { name: 'llama3:8b' }] }),
      })
    );

    await service.check();

    expect(service.unreachable()).toBe(false);
    expect(service.models()).toEqual(['llama3:8b', 'qwen2.5-coder:7b']);
  });

  it('is unreachable when Ollama does not answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await service.check();

    expect(service.unreachable()).toBe(true);
    expect(service.models()).toEqual([]);
  });

  it('streams the reply token by token, joining a token split across chunks', async () => {
    // "Hello" and " world" are two tokens; the second NDJSON line is split
    // across two network reads, which is the case the line buffer exists for.
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        streamed([
          '{"message":{"content":"Hello"},"done":false}\n{"message":{"con',
          'tent":" world"},"done":false}\n{"message":{"content":""},"done":true}\n',
        ])
      )
    );

    const tokens: string[] = [];
    const messages: ChatMessage[] = [{ role: 'user', content: 'hi' }];
    await service.chat('qwen2.5-coder:7b', messages, (text) => tokens.push(text));

    expect(tokens.join('')).toBe('Hello world');
  });

  it('throws with the status when Ollama refuses the chat', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404, body: null }));

    await expect(
      service.chat('gone', [{ role: 'user', content: 'hi' }], () => undefined)
    ).rejects.toThrow('404');
  });
});
