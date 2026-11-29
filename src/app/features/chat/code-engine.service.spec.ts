import { CodeEngineService } from './code-engine.service';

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
});
