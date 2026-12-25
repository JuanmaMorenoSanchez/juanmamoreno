import { CodeEngineService } from './code-engine.service';

/** A fetch Response whose body streams the given objects as newline-delimited JSON. */
function ndjson(lines: object[]) {
  const bytes = new TextEncoder().encode(lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  let sent = false;
  return {
    ok: true,
    body: {
      getReader: () => ({
        read: async () =>
          sent ? { done: true, value: undefined } : ((sent = true), { done: false, value: bytes }),
      }),
    },
  };
}

describe('CodeEngineService', () => {
  let service: CodeEngineService;

  beforeEach(() => {
    service = new CodeEngineService();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('reads the repository name and its files when the engine answers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ name: 'juanmamoreno', files: ['package.json', 'src/main.ts'] }),
      })
    );

    await service.check();

    expect(service.unreachable()).toBe(false);
    expect(service.name()).toBe('juanmamoreno');
    expect(service.files()).toEqual(['package.json', 'src/main.ts']);
  });

  it('is unreachable when the engine does not answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await service.check();

    expect(service.unreachable()).toBe(true);
    expect(service.files()).toEqual([]);
  });

  it('reads one file as text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ text: 'export const x = 1;' }) })
    );

    expect(await service.read('src/x.ts')).toBe('export const x = 1;');
  });

  it('throws the engine’s reason when a read is refused', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: 'that path is outside the repository' }),
      })
    );

    await expect(service.read('../secret')).rejects.toThrow('outside the repository');
  });

  it('streams each agent step and returns the closing summary and proposals', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          ndjson([
            { step: { tool: 'read_file', args: { path: 'src/a.ts' }, result: {} } },
            { step: { tool: 'run', args: { command: 'test' }, result: {} } },
            { final: 'Done.', proposals: [{ path: 'src/a.ts', content: 'export const a = 2;\n' }] },
          ])
        )
    );

    const steps: { tool: string }[] = [];
    const result = await service.agent('bump a', (s) => steps.push(s as { tool: string }));

    expect(steps.map((s) => s.tool)).toEqual(['read_file', 'run']);
    expect(result.final).toBe('Done.');
    expect(result.proposals).toEqual([{ path: 'src/a.ts', content: 'export const a = 2;\n' }]);
  });

  it('throws the streamed reason when the agent loop fails mid-run', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(ndjson([{ error: 'the coder model answered 500' }]))
    );

    await expect(service.agent('do a thing', () => {})).rejects.toThrow('coder model answered 500');
  });

  it('throws the engine’s reason when the agent is refused', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: 'task must be a non-empty string' }),
      })
    );

    await expect(service.agent('', () => {})).rejects.toThrow('non-empty');
  });
});
