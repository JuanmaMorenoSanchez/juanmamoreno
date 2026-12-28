import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { AtelierComponent, SETTLES, ticking } from './atelier.component';
import { CataloguePaintingService } from './catalogue-painting.service';
import { KeptService } from './kept.service';
import {
  AtelierEngineService,
  type FlowDef,
  type GraphRun,
  type JobState,
  type NodeTypeDef,
} from './engine.service';
import { NODE_WIDTH } from './node-canvas.component';

// jsdom has no IntersectionObserver, and the shelf now waits for one before it
// fetches a piece. Reporting every tile as visible is what the old eager fetch
// did, so what these tests observe is unchanged.
class MockIntersectionObserver {
  constructor(private readonly callback: IntersectionObserverCallback) {}

  observe(target: Element): void {
    this.callback(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver
    );
  }

  unobserve(): void {}
  disconnect(): void {}
}

// Before each rather than once: a test further down stubs `Image` and clears
// every global stub when it finishes, which used to take this one with it.
beforeEach(() => vi.stubGlobal('IntersectionObserver', MockIntersectionObserver));

const ISOLATE: NodeTypeDef = {
  key: 'isolate',
  label: 'Isolate',
  category: 'cut',
  summary: 'a box in, the exact shape out',
  help: 'Turns a rough box into the exact shape of what is inside it.',
  inputs: [
    { name: 'image', kind: 'image', optional: false },
    { name: 'box', kind: 'box', optional: false },
  ],
  outputs: [{ name: 'mask', kind: 'mask', optional: false }],
  params: [],
};

const SOURCE: NodeTypeDef = {
  key: 'painting',
  label: 'Painting',
  category: 'in',
  summary: 'where everything starts',
  help: 'The picture chosen above the canvas.',
  inputs: [],
  outputs: [{ name: 'image', kind: 'image', optional: false }],
  params: [],
};

/** Text to image: no inputs, so a graph of it alone uses no painting. */
const GENERATE: NodeTypeDef = {
  key: 'generate',
  label: 'Generate',
  category: 'paint',
  summary: 'a new picture from a sentence',
  help: 'Paints from a prompt, in a trained hand.',
  inputs: [],
  outputs: [{ name: 'image', kind: 'image', optional: false }],
  params: [],
};

/** A run that is already over, which is what most of these tests need. */
const done = (result: GraphRun): JobState => ({
  job: 'j1',
  state: 'done',
  node: null,
  doneNodes: 0,
  totalNodes: 0,
  step: 0,
  steps: 0,
  seconds: result.seconds,
  note: null,
  result,
  detail: null,
});

const A_NODE: NodeTypeDef = {
  key: 'find',
  label: 'Find',
  category: 'cut',
  summary: 'where something named might be',
  help: 'Asks where something is, by name.',
  inputs: [{ name: 'image', kind: 'image', optional: false }],
  outputs: [{ name: 'box', kind: 'box', optional: false }],
  params: [
    {
      name: 'phrase',
      kind: 'text',
      default: 'a girl',
      label: 'What to look for',
      choices: [],
      minimum: null,
      maximum: null,
      step: null,
      help: 'Short and concrete beats elaborate.',
    },
    {
      name: 'threshold',
      kind: 'number',
      default: 0.25,
      label: 'How sure',
      choices: [],
      minimum: 0.05,
      maximum: 0.9,
      step: 0.05,
      help: 'Lower finds more and is wrong more often.',
    },
  ],
};

/**
 * The page is a front end for a program on his own computer, and it knows the
 * name of no node.
 *
 * So the two things worth testing hardest are what it says when there is
 * nothing to talk to — the state it is in every time he opens it before
 * starting the engine — and that the palette really does come from the engine
 * rather than from a list in the template.
 */
describe('AtelierComponent', () => {
  const build = (
    options: {
      unreachable?: boolean;
      switching?: 'idle' | 'starting' | 'stopping';
      byId?: () => Promise<{
        blob: Blob;
        name: string;
        quality: 'original' | 'cached' | 'thumbnail';
        width: number;
        height: number;
      }>;
      onStart?: () => Promise<void>;
      onStop?: () => Promise<void>;
      catalogue?: NodeTypeDef[];
      flows?: FlowDef[];
      run?: () => Promise<GraphRun>;
      states?: JobState[];
      kept?: unknown[];
      onKeep?: () => Promise<unknown>;
      onJoin?: () => Promise<Blob>;
      stillHere?: { file: string; bytes: number; when: number; media: string }[];
      layerType?: string;
      onDisk?: () => Promise<never>;
      /** Which asks about the run refuse, counting from one. */
      refusals?: number;
      stored?: string;
    } = {}
  ) => {
    const unreachable = signal(options.unreachable ?? false);
    const health = signal(
      options.unreachable
        ? null
        : { device: 'cuda', resident: null, vramFreeMib: 7096, vramTotalMib: 8187 }
    );
    const sent: unknown[] = [];
    const composed: (Blob | null)[] = [];
    const switching = signal(options.switching ?? 'idle');
    const did: string[] = [];
    const keptCalls: Record<string, unknown>[] = [];
    const favourited: { id: string; favorite: boolean }[] = [];
    const forgotten: string[] = [];
    let refreshCalls = 0;
    const wantedByCall: string[] = [];
    const downloaded: string[] = [];
    const framed: string[] = [];
    /** Which pieces the shelf actually asked for the bytes of. */
    const fetched: string[] = [];
    const joined: { clips: Blob[]; width: number; height: number }[] = [];
    let asked = -1;
    const queued: JobState[] = options.states ?? [
      {
        job: 'j1',
        state: 'done',
        node: null,
        doneNodes: 0,
        totalNodes: 0,
        step: 0,
        steps: 0,
        seconds: 1,
        note: null,
        result: { batch: 'a', seconds: 1, produced: {}, saved: [] },
        detail: null,
      },
    ];

    try {
      if (options.stored) localStorage.setItem('juanmamoreno.atelier.graph', options.stored);
      else localStorage.removeItem('juanmamoreno.atelier.graph');
    } catch {
      // jsdom without storage; the component copes and so does this.
    }

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AtelierComponent],
      providers: [
        provideZonelessChangeDetection(),
        // The atelier reads `?from=` so the Assets page can hand it a layer.
        // Nothing in these tests arrives that way.
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({}) } },
        },
        {
          provide: KeptService,
          useValue: {
            pieces: signal(options.kept ?? []),
            // Blob urls, because the route wants a credential an `img`
            // cannot send and the tag fetches nothing itself.
            urls: signal(
              Object.fromEntries(
                ((options.kept ?? []) as { id: string }[]).map((p) => [p.id, `blob:fake/${p.id}`])
              )
            ),
            show: (id: string) => {
              fetched.push(id);
              return Promise.resolve();
            },
            saving: signal(false),
            refresh: () => {
              refreshCalls++;
              return Promise.resolve();
            },
            keep: (picture: Blob, about: Record<string, unknown>) => {
              keptCalls.push(about);
              return options.onKeep?.() ?? Promise.resolve({ id: 'k1', ...about });
            },
            forget: (id: string) => {
              forgotten.push(id);
              return Promise.resolve();
            },
            setFavorite: (id: string, favorite: boolean) => {
              favourited.push({ id, favorite });
              return Promise.resolve();
            },
            imageUrl: (id: string) => `/api/atelier-pieces/${id}/image`,
            // Read off the picture's own size, as the real one does.
            qualityOf: (piece: { width: number; height: number }) =>
              Math.min(piece.width, piece.height) >= 2500 ? 'high' : 'web',
            trouble: signal<Record<string, string>>({}),
            isClip: (piece: { media?: string }) => piece.media === 'video/mp4',
            // Which clips were read back as a still. The decoding itself has
            // its own spec, driven against a stand-in video element; jsdom
            // decodes nothing.
            lastFrame: (piece: { id: string }) => {
              framed.push(piece.id);
              return Promise.resolve(new Blob(['a frame'], { type: 'image/png' }));
            },
            download: (piece: { id: string }) => {
              downloaded.push(piece.id);
              return Promise.resolve();
            },
          },
        },
        {
          // Reaching the real one would reach ARTWORK_PORT and the network.
          provide: CataloguePaintingService,
          useValue: {
            // Which quality each call asked for, since that is the whole of
            // what the two Run buttons do.
            asked: wantedByCall,
            byId: (_id: string, wanted = 'web') => {
              wantedByCall.push(wanted);
              return (
                options.byId?.() ??
                Promise.resolve({
                  blob: new Blob([new Uint8Array([1])]),
                  name: 'Rockets win I',
                  quality: wanted === 'high' ? ('original' as const) : ('cached' as const),
                  width: wanted === 'high' ? 3000 : 1024,
                  height: wanted === 'high' ? 3180 : 1086,
                  reduced: wanted === 'high',
                })
              );
            },
          },
        },
        {
          provide: AtelierEngineService,
          useValue: {
            health,
            unreachable,
            checking: signal(false),
            switching,
            check: () => Promise.resolve(),
            start: () => {
              did.push('start');
              return options.onStart?.() ?? Promise.resolve();
            },
            stop: () => {
              did.push('stop');
              return options.onStop?.() ?? Promise.resolve();
            },
            evict: () => Promise.resolve(),
            layerUrl: (file: string) => `http://127.0.0.1:7860/layer/${file}`,
            // Through the service, which is what annotates a request to
            // 127.0.0.1 as one the browser is allowed to make.
            layerBytes: () =>
              Promise.resolve(new Blob([new Uint8Array([1])], { type: options.layerType ?? '' })),
            // SOURCE as well as the node under test: the painting is
            // chosen inside the Painting box now, so a canvas without one
            // has nowhere to choose it.
            catalogue: () => Promise.resolve(options.catalogue ?? [SOURCE, A_NODE]),
            flows: () => Promise.resolve(options.flows ?? []),
            startGraph: (_p: Blob, graph: unknown, composition?: Blob | null) => {
              sent.push(graph);
              composed.push(composition ?? null);
              // A rejecting `run` now stands for the engine refusing the graph.
              return options.run ? options.run().then(() => queued[0]) : Promise.resolve(queued[0]);
            },
            // Each ask walks one along the states given, holding on the last.
            job: () => {
              asked += 1;
              // The first `refusals` asks are dropped requests, not a failed run.
              if (options.refusals && asked <= options.refusals) {
                return Promise.reject(new Error('the engine did not answer'));
              }
              return Promise.resolve(queued[Math.min(asked + 1, queued.length - 1)]);
            },
            cancelJob: () => {
              did.push('cancel');
              return Promise.resolve();
            },
            stillHere: () => options.onDisk?.() ?? Promise.resolve(options.stillHere ?? []),
            // What was sent to be joined, and in what order — the order is
            // the whole of what a join decides.
            join: (clips: Blob[], size: { width: number; height: number }) => {
              joined.push({ clips, ...size });
              return (
                options.onJoin?.() ?? Promise.resolve(new Blob(['mp4'], { type: 'video/mp4' }))
              );
            },
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(AtelierComponent);
    fixture.detectChanges();
    return {
      fixture,
      host: fixture.nativeElement as HTMLElement,
      sent,
      composed,
      did,
      unreachable,
      keptCalls,
      favourited,
      forgotten,
      /** How many times the shelf has been re-pulled from the backend. */
      refreshes: () => refreshCalls,
      wantedByCall,
      downloaded,
      joined,
      framed,
      fetched,
      /** How many times the engine has been asked about the run. */
      asks: () => asked,
    };
  };

  const at = (host: HTMLElement, id: string) =>
    host.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;

  /** Reach past `protected`, which is a compiler nicety rather than a boundary. */
  const guts = (fixture: ReturnType<typeof build>['fixture']) =>
    fixture.componentInstance as unknown as {
      painting: { set(f: File | null): void };
      nodes: { set(v: unknown[]): void; (): unknown[] };
      edges: { set(v: unknown[]): void; (): unknown[] };
      catalogue: { (): NodeTypeDef[] };
      redraw(drawn: unknown): void;
      run(wanted?: 'web' | 'high'): Promise<void>;
      toggleEngine(): Promise<void>;
      behind: { (): string | null };
      tokenId: { set(v: string): void };
      byId(wanted?: 'web' | 'high'): Promise<void>;
      at: { (): 'web' | 'high' | null };
      arranging: { set(v: unknown): void; (): unknown };
      arranged(made: { arrangement: string; picture: Blob }): void;
      arrangementOf(node: unknown): string;
      fullSize(piece: { id: string }): void;
      paintingSize: { set(v: { width: number; height: number } | null): void };
      enlargeTooBig: { (): number | null };
      failure: { (): string | null };
      selected: { (): Set<string> };
      toggleSelected(id: string): void;
      clearSelection(): void;
      favouriteSelected(favorite: boolean): Promise<void>;
      deleteSelected(): Promise<void>;
      enlargeSelected(): Promise<void>;
      filmSelected(): Promise<void>;
    };

  /**
   * Let the constructor's fetches land.
   *
   * `whenStable` is no use: the catalogue and the flows are fetched from the
   * constructor and not awaited there, so Angular has no idea either is
   * outstanding. A turn of the task queue is what settles them.
   */
  const drained = () => new Promise((settle) => setTimeout(settle, 0));

  const aPainting = () => new File([new Uint8Array([1])], 'p.png', { type: 'image/png' });

  it('says the engine is not answering, and that the site is not at fault', () => {
    const { host } = build({ unreachable: true });
    const down = at(host, 'engine-down');

    expect(down).not.toBeNull();
    expect(down?.textContent).toContain('127.0.0.1:7860');
    expect(down?.textContent).toContain('There is nothing wrong with the site');
  });

  it('names all three reasons it could be unreachable, including the one Chrome causes', () => {
    const { host } = build({ unreachable: true });
    const text = at(host, 'engine-down')?.textContent ?? '';

    expect(text).toContain('not running');
    expect(text).toContain('different machine');
    expect(text).toContain('Chrome refused');
  });

  it('shows what is left of the card when it is answering', () => {
    const { host } = build();

    expect(at(host, 'engine-up')?.textContent).toContain('7096');
  });

  it('builds its palette from what the engine says it can do', async () => {
    // The whole point of the arrangement: a node added to the engine appears
    // here without this page changing. So the palette must not be a list in a
    // template, and this is what proves it is not.
    const { fixture } = build({
      catalogue: [{ ...A_NODE, key: 'invented', label: 'Invented Later' }],
    });
    // The catalogue is fetched from the constructor and not awaited there, so
    // Angular has no idea it is outstanding. Let the microtasks drain.
    await new Promise((settle) => setTimeout(settle, 0));
    fixture.detectChanges();

    expect(
      guts(fixture)
        .catalogue()
        .map((t) => t.label)
    ).toEqual(['Invented Later']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Invented Later');
  });

  it('shows no canvas or run controls while the engine is unreachable', () => {
    // Nothing to run on and nothing to draw, so the working surface is not
    // shown at all until the engine answers — only the way to start it.
    const { host } = build({ unreachable: true });

    expect(at(host, 'run')).toBeNull();
    expect(host.querySelector('app-node-canvas')).toBeNull();
    expect(at(host, 'engine-switch')).not.toBeNull();
  });

  it('will not run with an empty canvas', () => {
    const { fixture, host } = build();
    guts(fixture).painting.set(aPainting());
    fixture.detectChanges();

    expect((at(host, 'run') as HTMLButtonElement).disabled).toBe(true);
  });

  it('sends the graph in the shape the engine reads', async () => {
    // Nodes keyed by id, edges flattened to quadruples. Getting this wrong is
    // a 400 that names a node that does not exist.
    const { fixture, sent } = build();
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({
      nodes: [
        { id: 'src', type: 'painting', x: 0, y: 0, params: {} },
        { id: 'f', type: 'find', x: 0, y: 0, params: { phrase: 'a girl' } },
      ],
      edges: [{ from: ['src', 'image'], to: ['f', 'image'] }],
    });
    await parts.run();

    expect(sent[0]).toEqual({
      nodes: {
        src: { type: 'painting', params: {} },
        f: { type: 'find', params: { phrase: 'a girl' } },
      },
      edges: [['src', 'image', 'f', 'image']],
    });
  });

  /**
   * The Compose box, which is the one box whose setting is a picture.
   *
   * The arrangement goes on the node as json so a saved graph still holds it;
   * the png cannot, at three megabytes, so it is held beside the graph and
   * sent with the run. Both halves, because either one alone is a box that
   * looks arranged and composes nothing, or one that composes and forgets.
   */
  it('puts the arrangement on the node and sends the picture with the run', async () => {
    const { fixture, sent, composed } = build();
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    const node = { id: 'c', type: 'compose', x: 0, y: 0, params: {} };
    parts.redraw({ nodes: [node], edges: [] });

    parts.arranging.set(node);
    const picture = new Blob(['png'], { type: 'image/png' });
    parts.arranged({
      arrangement: '{"ground":"square","paper":"none","pieces":[{"id":"a","x":1,"y":2,"scale":1}]}',
      picture,
    });
    await parts.run();

    expect(sent[0]).toEqual({
      nodes: {
        c: {
          type: 'compose',
          params: {
            arrangement:
              '{"ground":"square","paper":"none","pieces":[{"id":"a","x":1,"y":2,"scale":1}]}',
          },
        },
      },
      edges: [],
    });
    expect(composed[0]).toBe(picture);
  });

  // Every other graph, which is all of them so far: the field is optional on
  // the engine for exactly this reason.
  it('sends no picture for a graph with no Compose box in it', async () => {
    const { fixture, composed } = build();
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({ nodes: [{ id: 'src', type: 'painting', x: 0, y: 0, params: {} }], edges: [] });
    await parts.run();

    expect(composed[0]).toBeNull();
  });

  it("repeats the engine's complaint, which names the node at fault", async () => {
    const { fixture, host } = build({
      run: () => Promise.reject(new Error("'shape' (Isolate) has nothing joined to: box")),
    });
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({ nodes: [{ id: 'a', type: 'find', x: 0, y: 0, params: {} }], edges: [] });
    await parts.run();
    fixture.detectChanges();

    expect(at(host, 'failure')?.textContent).toContain('Isolate');
  });

  it('warns that a result is not evidence the thing was there', async () => {
    const { fixture, host } = build({
      states: [done({ batch: 'a', seconds: 2, produced: {}, saved: ['a-girl.png'] })],
    });
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({ nodes: [{ id: 'a', type: 'find', x: 0, y: 0, params: {} }], edges: [] });
    await parts.run();
    fixture.detectChanges();

    expect(at(host, 'result')?.textContent).toContain('not evidence');
  });

  it('says so when a run produced nothing, rather than showing an empty box', async () => {
    const { fixture, host } = build({
      states: [done({ batch: 'a', seconds: 1, produced: {}, saved: [] })],
    });
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({ nodes: [{ id: 'a', type: 'find', x: 0, y: 0, params: {} }], edges: [] });
    await parts.run();
    fixture.detectChanges();

    expect(at(host, 'result')?.textContent).toContain('nothing to keep');
  });

  it('offers a switch whether the engine is up or down', () => {
    // It is the one control that has to be reachable in both states: when the
    // engine is down, everything else on the page is unusable.
    expect(at(build({ unreachable: true }).host, 'engine-switch')).not.toBeNull();
    expect(at(build().host, 'engine-switch')).not.toBeNull();
  });

  it('says which way it is going while it goes', async () => {
    const starting = build({ unreachable: true, switching: 'starting' });
    expect(at(starting.host, 'engine-switch')?.textContent).toContain('Switching on');

    const stopping = build({ switching: 'stopping' });
    expect(at(stopping.host, 'engine-switch')?.textContent).toContain('Switching off');
  });

  it('cannot be pressed again while it is switching', () => {
    const { host } = build({ switching: 'starting', unreachable: true });

    expect((at(host, 'engine-switch') as HTMLButtonElement).disabled).toBe(true);
  });

  it('starts when it is off and stops when it is on', async () => {
    const off = build({ unreachable: true });
    (at(off.host, 'engine-switch') as HTMLButtonElement).click();
    await new Promise((settle) => setTimeout(settle, 0));
    expect(off.did).toEqual(['start']);

    const on = build();
    (at(on.host, 'engine-switch') as HTMLButtonElement).click();
    await new Promise((settle) => setTimeout(settle, 0));
    expect(on.did).toEqual(['stop']);
  });

  it('repeats the reason when stopping is refused mid-run', async () => {
    // An edit takes eighteen minutes. Refusing is right; saying nothing is not.
    const { fixture, host } = build({
      onStop: () => Promise.reject(new Error('something is still running')),
    });
    (at(host, 'engine-switch') as HTMLButtonElement).click();
    await new Promise((settle) => setTimeout(settle, 0));
    fixture.detectChanges();

    expect(at(host, 'failure')?.textContent).toContain('still running');
  });

  it('says so when Windows was asked and nothing answered', async () => {
    const { fixture, host } = build({
      unreachable: true,
      onStart: () => Promise.reject(new Error('Is the atelier:// handler installed?')),
    });
    (at(host, 'engine-switch') as HTMLButtonElement).click();
    await new Promise((settle) => setTimeout(settle, 0));
    fixture.detectChanges();

    expect(at(host, 'failure')?.textContent).toContain('handler installed');
  });

  it('says which box is short of a wire, before anything is sent', async () => {
    // The engine refuses accurately — "(Isolate) has nothing joined to: image"
    // — but that arrives after a round trip and reads like the model failed to
    // find something, when a wire is missing. Isolate wants the painting as
    // well as the box.
    const { fixture, host } = build({ catalogue: [ISOLATE] });
    await new Promise((settle) => setTimeout(settle, 0));
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({
      nodes: [{ id: 'iso', type: 'isolate', x: 0, y: 0, params: {} }],
      edges: [],
    });
    fixture.detectChanges();

    expect(at(host, 'blocker')?.textContent).toContain('Isolate needs image and box');
  });

  it('says the Painting box needs a painting when none is loaded', async () => {
    // A graph that does use the painting — it has a Painting box — still
    // requires one, and says so rather than leaving Run dead.
    const { fixture, host } = build({ catalogue: [SOURCE] });
    await new Promise((settle) => setTimeout(settle, 0));
    guts(fixture).redraw({
      nodes: [{ id: 'src', type: 'painting', x: 0, y: 0, params: {} }],
      edges: [],
    });
    fixture.detectChanges();

    expect(at(host, 'blocker')?.textContent).toContain('The Painting box has no painting');
    expect((at(host, 'run') as HTMLButtonElement).disabled).toBe(true);
  });

  it('caps an Enlarge at the size the backend save allows', async () => {
    // The save goes through Cloud Run, which refuses a body over ~2560² as PNG,
    // so the page blocks an Enlarge that would exceed it — the engine itself is
    // left uncapped. The result is the output pixel size when over, else null.
    const { fixture } = build({});
    await drained();
    const parts = guts(fixture);
    parts.nodes.set([{ id: 'e', type: 'enlarge', x: 0, y: 0, params: { scale: 2 } }]);

    parts.paintingSize.set({ width: 2560, height: 2560 });
    expect(parts.enlargeTooBig()).toBe(5120); // 2560 × 2 is over the cap

    parts.paintingSize.set({ width: 1000, height: 1000 });
    expect(parts.enlargeTooBig()).toBeNull(); // 2000 fits

    // No Enlarge on the canvas: the cap never fires, however big the painting.
    parts.nodes.set([{ id: 'p', type: 'painting', x: 0, y: 0, params: {} }]);
    parts.paintingSize.set({ width: 4000, height: 4000 });
    expect(parts.enlargeTooBig()).toBeNull();
  });

  it('runs a Generate graph with no painting, because it uses none', async () => {
    // The screenshot case: a bare Generate (text to image) has no Painting box,
    // so it needs no painting loaded. Run must be live, and the graph sent.
    const { fixture, host, sent } = build({ catalogue: [GENERATE] });
    await new Promise((settle) => setTimeout(settle, 0));
    const parts = guts(fixture);
    parts.redraw({
      nodes: [{ id: 'g', type: 'generate', x: 0, y: 0, params: {} }],
      edges: [],
    });
    fixture.detectChanges();

    expect(at(host, 'blocker')).toBeNull();
    expect((at(host, 'run') as HTMLButtonElement).disabled).toBe(false);

    await parts.run();
    expect(sent).toHaveLength(1);
  });

  /**
   * The shelf's bulk bar: tick several kept pieces and act on them at once.
   *
   * Favourite and delete run the record operations across the set; Enlarge
   * sends each picture to the engine in turn. The one thing worth pinning is
   * that a picture whose enlargement would clear the save cap is left out — it
   * can be made but not saved — the same cap the single Enlarge box enforces.
   */
  describe('bulk actions on the shelf', () => {
    const ENLARGE_FLOW: FlowDef = {
      key: 'enlarge',
      label: 'Enlarge',
      blurb: 'bigger, keeping the marks',
      about: '',
      nodes: [
        { at: 'painting', type: 'painting', params: {}, column: 0, row: 0 },
        { at: 'big', type: 'enlarge', params: { scale: 2 }, column: 1, row: 0 },
      ],
      edges: [['painting', 'image', 'big', 'image']],
    };

    const aLayer = (over: Partial<{ id: string; width: number; height: number }> = {}) => ({
      id: 'a',
      name: 'a cut',
      tokenId: '2',
      kind: 'layer',
      media: 'image/png',
      width: 1000,
      height: 1000,
      bytes: 10,
      created: '',
      ...over,
    });

    it('shows the bar with a count once something is ticked, and clears it', async () => {
      const { fixture, host } = build({ kept: [aLayer({ id: 'a' }), aLayer({ id: 'b' })] });
      await drained();
      const parts = guts(fixture);

      expect(at(host, 'bulk-bar')).toBeNull();

      parts.toggleSelected('a');
      parts.toggleSelected('b');
      fixture.detectChanges();
      expect(at(host, 'bulk-count')?.textContent).toContain('2 selected');

      parts.toggleSelected('a'); // untick one
      fixture.detectChanges();
      expect(at(host, 'bulk-count')?.textContent).toContain('1 selected');

      parts.clearSelection();
      fixture.detectChanges();
      expect(at(host, 'bulk-bar')).toBeNull();
    });

    it('stars every selected piece', async () => {
      const made = build({ kept: [aLayer({ id: 'a' }), aLayer({ id: 'b' })] });
      await drained();
      const parts = guts(made.fixture);
      parts.toggleSelected('a');
      parts.toggleSelected('b');

      await parts.favouriteSelected(true);

      expect(made.favourited).toEqual([
        { id: 'a', favorite: true },
        { id: 'b', favorite: true },
      ]);
    });

    it('leaves out a piece already at the cap, rather than making one it cannot save', async () => {
      // 1400 × 2 = 2800, over the 2560 save cap, so the engine is never asked.
      const made = build({
        flows: [ENLARGE_FLOW],
        kept: [aLayer({ id: 'big', width: 1400, height: 1400 })],
      });
      await drained();
      const parts = guts(made.fixture);
      parts.toggleSelected('big');

      await parts.enlargeSelected();

      expect(made.sent).toHaveLength(0);
      expect(parts.failure() ?? '').toContain('2560px limit');
    });

    const FILM_FLOW: FlowDef = {
      key: 'film-it',
      label: 'Film it',
      blurb: 'a painting into a few seconds of video',
      about: '',
      nodes: [
        { at: 'painting', type: 'painting', params: {}, column: 0, row: 0 },
        { at: 'film', type: 'video', params: { prompt: 'x', seconds: 5 }, column: 1, row: 0 },
      ],
      edges: [['painting', 'image', 'film', 'image']],
    };

    it('films each selected picture, with the prompt that made it or an ambient default', async () => {
      // The clip is selected too and must be left out: a clip is not a picture
      // to film. The result produces no `.mp4`, so this stops at the graph it
      // sent — which is where the prompt choice lives — and never reaches the
      // clip decode, which jsdom cannot do anyway.
      const made = build({
        flows: [FILM_FLOW],
        kept: [
          { ...aLayer({ id: 'painted' }), prompt: 'goats at sunset' },
          aLayer({ id: 'plain' }),
          { ...aLayer({ id: 'already' }), media: 'video/mp4' },
        ],
      });
      await drained();
      const parts = guts(made.fixture);
      parts.toggleSelected('painted');
      parts.toggleSelected('plain');
      parts.toggleSelected('already');

      // The shelf fetches a picture's bytes off its blob url before filming it;
      // jsdom cannot fetch a blob url, so the bytes are stubbed.
      const realFetch = globalThis.fetch;
      globalThis.fetch = (() =>
        Promise.resolve({ blob: () => Promise.resolve(new Blob([new Uint8Array([1])])) })) as never;
      try {
        await parts.filmSelected();
      } finally {
        globalThis.fetch = realFetch;
      }

      expect(made.sent).toHaveLength(2);
      const film = (graph: unknown) =>
        (graph as { nodes: { film: { params: Record<string, unknown> } } }).nodes.film.params;
      // The picture that was generated films with its own prompt; the one cut
      // from a painting films with the ambient default. Both at the short length.
      expect(film(made.sent[0])['prompt']).toBe('goats at sunset');
      expect(film(made.sent[1])['prompt']).toBe('the light shifts slowly, dust drifts');
      expect(film(made.sent[0])['seconds']).toBe(3);
    });
  });

  it('will not run while a required port is empty', async () => {
    const { fixture, host } = build({ catalogue: [ISOLATE] });
    await new Promise((settle) => setTimeout(settle, 0));
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({
      nodes: [{ id: 'iso', type: 'isolate', x: 0, y: 0, params: {} }],
      edges: [],
    });
    fixture.detectChanges();

    expect((at(host, 'run') as HTMLButtonElement).disabled).toBe(true);
  });

  it('stops complaining once every required port is joined', async () => {
    // The painting feeds Find and Isolate both, which is the shape that was
    // missed: one output can and must go to more than one box.
    const { fixture, host } = build({ catalogue: [SOURCE, A_NODE, ISOLATE] });
    await new Promise((settle) => setTimeout(settle, 0));
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({
      nodes: [
        { id: 'src', type: 'painting', x: 0, y: 0, params: {} },
        { id: 'f', type: 'find', x: 0, y: 0, params: {} },
        { id: 'iso', type: 'isolate', x: 0, y: 0, params: {} },
      ],
      edges: [
        { from: ['src', 'image'], to: ['f', 'image'] },
        { from: ['src', 'image'], to: ['iso', 'image'] },
        { from: ['f', 'box'], to: ['iso', 'box'] },
      ],
    });
    fixture.detectChanges();

    expect(at(host, 'blocker')).toBeNull();
  });

  it('ignores an optional port that is left alone', async () => {
    // A mask on Edit may be left empty on purpose; complaining about it would
    // train him to ignore the warning.
    const optional: NodeTypeDef = {
      ...ISOLATE,
      key: 'edit',
      label: 'Edit',
      inputs: [
        { name: 'image', kind: 'image', optional: false },
        { name: 'mask', kind: 'mask', optional: true },
      ],
    };
    const { fixture, host } = build({ catalogue: [optional] });
    await new Promise((settle) => setTimeout(settle, 0));
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({
      nodes: [{ id: 'e', type: 'edit', x: 0, y: 0, params: {} }],
      edges: [{ from: ['e', 'mask'], to: ['e', 'image'] }],
    });
    fixture.detectChanges();

    expect(at(host, 'blocker')).toBeNull();
  });

  /** A run still going, as the engine would describe it. */
  const going = (over: Partial<JobState> = {}): JobState => ({
    job: 'j1',
    state: 'running',
    node: 'Edit',
    doneNodes: 1,
    totalNodes: 3,
    step: 4,
    steps: 20,
    seconds: 412,
    note: null,
    result: null,
    detail: null,
    ...over,
  });

  const start = async (fixture: ReturnType<typeof build>['fixture']) => {
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({ nodes: [{ id: 'a', type: 'find', x: 0, y: 0, params: {} }], edges: [] });
    const running = parts.run();
    // Let the first poll land; the page waits a second between asks.
    await new Promise((settle) => setTimeout(settle, 1100));
    return { parts, running };
  };

  it('says which box it is on and how far through, while it works', async () => {
    // Eighteen minutes of a spinner is indistinguishable from a hang, which is
    // the whole reason a run is now followed rather than awaited.
    const { fixture, host } = build({ states: [going(), going()] });
    await start(fixture);
    fixture.detectChanges();

    const said = at(host, 'progress')?.textContent ?? '';
    expect(said).toContain('Edit');
    expect(said).toContain('2 of 3');
    expect(said).toContain('step 4 of 20');
  });

  it('says what it is doing when there is nothing to count', async () => {
    // The first edit of a session spends about four minutes building its
    // pipeline before step one, and "step 0 of 0" looks like nothing at all.
    const { fixture, host } = build({
      // Both: the first is what startGraph answered, the second what the
      // first poll returns, and the note is meant to survive into polling.
      states: [
        going({ steps: 0, step: 0, note: 'preparing the model' }),
        going({ steps: 0, step: 0, note: 'preparing the model' }),
      ],
    });
    await start(fixture);
    fixture.detectChanges();

    expect(at(host, 'progress')?.textContent).toContain('preparing the model');
  });

  it('offers a way to stop, and asks the engine when pressed', async () => {
    const { fixture, host, did } = build({ states: [going(), going()] });
    await start(fixture);
    fixture.detectChanges();

    (at(host, 'stop') as HTMLButtonElement).click();
    await new Promise((settle) => setTimeout(settle, 0));

    expect(did).toContain('cancel');
  });

  /**
   * An edit is eighteen minutes and the run is at the engine, not in this page.
   * A single dropped request used to end the watching and report "the engine
   * did not answer" over a run that was going perfectly well.
   */
  it('rides out a dropped answer rather than calling the run failed', async () => {
    const { fixture, host } = build({
      refusals: 1,
      states: [going(), going(), done({ batch: 'a', seconds: 1, produced: {}, saved: [] })],
    });
    const { running } = await start(fixture);
    // One refused ask, then two that answer.
    await new Promise((settle) => setTimeout(settle, 2200));
    await running;
    fixture.detectChanges();

    expect(at(host, 'failure')).toBeNull();
  });

  /** Three in a row is the engine having gone, which is worth saying. */
  it('gives up once the engine has stopped answering altogether', async () => {
    const { fixture, host } = build({ refusals: 99, states: [going(), going()] });
    const { running } = await start(fixture);
    await new Promise((settle) => setTimeout(settle, 3300));
    await running;
    fixture.detectChanges();

    expect(at(host, 'failure')?.textContent).toContain('did not answer');
  });

  /**
   * Leaving the atelier mid-run left the polling going for the life of the tab:
   * a request a second, for ever, about a job nobody was looking at.
   */
  it('stops asking about a run once the page has gone', async () => {
    const { fixture, asks } = build({ states: [going(), going(), going(), going(), going()] });
    await start(fixture);
    const whenLeft = asks();

    fixture.destroy();
    await new Promise((settle) => setTimeout(settle, 3300));

    // At most the one ask already in flight when the page went.
    expect(asks() - whenLeft).toBeLessThanOrEqual(1);
  });

  it('tells stopped apart from broken', async () => {
    // One is something he did and the other is something that went wrong, and
    // a page that says "failed" for both teaches him to distrust it.
    const { fixture, host } = build({
      states: [going(), { ...going(), state: 'cancelled', detail: 'stopped' }],
    });
    const { running } = await start(fixture);
    await running;
    fixture.detectChanges();

    const said = at(host, 'failure')?.textContent ?? '';
    expect(said).toContain('Stopped');
    expect(said).not.toContain('failed');
  });

  it('shows how long the run took, which only the run knows', async () => {
    // The engine answers the moment a run starts, so the graph's own result
    // carries no elapsed time — it reads "Ran in s" if taken from there.
    const { fixture, host } = build({
      states: [
        going(),
        { ...done({ batch: 'a', seconds: 0, produced: {}, saved: [] }), seconds: 47 },
      ],
    });
    const { running } = await start(fixture);
    await running;
    fixture.detectChanges();

    expect(at(host, 'result')?.textContent).toContain('47');
  });

  it('shows nothing of a run once it is over', async () => {
    const { fixture, host } = build({
      states: [going(), done({ batch: 'a', seconds: 2, produced: {}, saved: [] })],
    });
    const { running } = await start(fixture);
    await running;
    fixture.detectChanges();

    expect(at(host, 'progress')).toBeNull();
  });

  it('offers to show the painting moving only once a Depth box has made a map', async () => {
    const withoutDepth = build({
      states: [done({ batch: 'a', seconds: 1, produced: {}, saved: [] })],
    });
    const first = await start(withoutDepth.fixture);
    await first.running;
    withoutDepth.fixture.detectChanges();
    expect(at(withoutDepth.host, 'see-it-move')).toBeNull();
  });

  it('finds the depth map through the graph, not by guessing at a filename', async () => {
    // The page knows which boxes are Depth boxes and the run says what each
    // box produced. Matching on a name would break the moment two runs are
    // kept, or a file is called something else.
    const { fixture, host } = build({
      states: [
        going(),
        done({
          batch: 'a',
          seconds: 4,
          produced: { d: { file: 'a-depth.png' } },
          saved: ['a-depth.png'],
        }),
      ],
    });
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({
      nodes: [
        { id: 'src', type: 'painting', x: 0, y: 0, params: {} },
        { id: 'd', type: 'depth', x: 0, y: 0, params: {} },
      ],
      edges: [{ from: ['src', 'image'], to: ['d', 'image'] }],
    });
    const running = parts.run();
    await new Promise((settle) => setTimeout(settle, 1100));
    await running;
    fixture.detectChanges();

    expect(at(host, 'see-it-move')).not.toBeNull();
  });

  it('finds the filled background the same way, for the parallax to show', async () => {
    // What a shifted slice reveals. Found through the graph, like the depth
    // map: a Fill box and what the run says it produced.
    const { fixture } = build({
      states: [
        going(),
        done({
          batch: 'a',
          seconds: 4,
          produced: { d: { file: 'a-depth.png' }, f: { file: 'a-background.png' } },
          saved: ['a-depth.png', 'a-background.png'],
        }),
      ],
    });
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({
      nodes: [
        { id: 'src', type: 'painting', x: 0, y: 0, params: {} },
        { id: 'd', type: 'depth', x: 0, y: 0, params: {} },
        { id: 'f', type: 'fill', x: 0, y: 0, params: {} },
      ],
      edges: [{ from: ['src', 'image'], to: ['d', 'image'] }],
    });
    const running = parts.run();
    await new Promise((settle) => setTimeout(settle, 1100));
    await running;

    expect(parts.behind()).toContain('a-background.png');
  });

  it('has no background to show when the graph has no Fill in it', async () => {
    const { fixture } = build({
      states: [
        going(),
        done({ batch: 'a', seconds: 4, produced: { d: { file: 'a-depth.png' } }, saved: [] }),
      ],
    });
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({
      nodes: [{ id: 'd', type: 'depth', x: 0, y: 0, params: {} }],
      edges: [],
    });
    const running = parts.run();
    await new Promise((settle) => setTimeout(settle, 1100));
    await running;

    expect(parts.behind()).toBeNull();
  });

  describe('a clip', () => {
    const filmed = (produced: Record<string, Record<string, unknown>>) => ({
      states: [going(), done({ batch: 'a', seconds: 3600, produced, saved: [] })],
    });

    const ran = async (fixture: ReturnType<typeof build>['fixture']) => {
      const parts = guts(fixture);
      parts.painting.set(aPainting());
      parts.redraw({
        nodes: [
          { id: 'src', type: 'painting', x: 0, y: 0, params: {} },
          { id: 'film', type: 'video', x: 0, y: 0, params: {} },
        ],
        edges: [{ from: ['src', 'image'], to: ['film', 'image'] }],
      });
      const running = parts.run();
      await new Promise((settle) => setTimeout(settle, 1100));
      await running;
      fixture.detectChanges();
    };

    it('plays it, rather than trying to show it as a picture', async () => {
      // The clip is deliberately not in `run.saved`: that list is rendered in
      // an img and offered to the bucket, and an mp4 in it drew a broken
      // image beside a Save that could not have worked.
      const { fixture, host } = build(filmed({ film: { file: 'a-clip.mp4', frames: 25 } }));
      await ran(fixture);

      const player = at(host, 'clip-a-clip.mp4')?.querySelector('video');
      expect(player).not.toBeNull();
      expect(player?.getAttribute('src')).toContain('a-clip.mp4');
    });

    it('gives it controls and leaves it stopped', async () => {
      // An hour of work is looked at deliberately. Nothing autoplays.
      const { fixture, host } = build(filmed({ film: { file: 'a-clip.mp4', frames: 25 } }));
      await ran(fixture);
      const player = at(host, 'clip-a-clip.mp4')?.querySelector('video');

      expect(player?.hasAttribute('controls')).toBe(true);
      expect(player?.hasAttribute('autoplay')).toBe(false);
      expect(player?.hasAttribute('loop')).toBe(false);
    });

    it('does not warn about naming, because a clip names nothing', async () => {
      // Measured under a real Film it run: the warning about the model
      // returning its best-shaped guess sat under a clip, where nothing had
      // been asked for by name and nothing had been scored.
      const { fixture, host } = build(filmed({ film: { file: 'a-clip.mp4', frames: 25 } }));
      await ran(fixture);

      expect(host.textContent).not.toContain('not evidence the thing was in the painting');
    });

    it('still warns when something was asked for by name', async () => {
      const { fixture, host } = build(filmed({ film: { file: 'a-clip.mp4', frames: 25 } }));
      const parts = guts(fixture);
      parts.painting.set(aPainting());
      parts.redraw({
        nodes: [
          { id: 'src', type: 'painting', x: 0, y: 0, params: {} },
          { id: 'look', type: 'find', x: 0, y: 0, params: { phrase: 'a girl' } },
        ],
        edges: [{ from: ['src', 'image'], to: ['look', 'image'] }],
      });
      const running = parts.run();
      await new Promise((settle) => setTimeout(settle, 1100));
      await running;
      fixture.detectChanges();

      expect(host.textContent).toContain('not evidence the thing was in the painting');
    });

    it('saves the clip on its own and says it is kept', async () => {
      const { fixture, host, keptCalls } = build(
        filmed({ film: { file: 'a-clip.mp4', frames: 25 } })
      );
      await ran(fixture);

      expect(keptCalls).toHaveLength(1);
      expect(at(host, 'clip-a-clip.mp4')?.textContent).toContain('Kept');
    });

    it('keeps the clip on its own, without a press', async () => {
      const { fixture, keptCalls } = build(
        filmed({ film: { file: 'a-clip.mp4', frames: 25, width: 768, height: 832 } })
      );
      await ran(fixture);

      expect(keptCalls).toHaveLength(1);
      expect(keptCalls[0]['kind']).toBe('clip');
      expect(keptCalls[0]['media']).toBe('video/mp4');
    });

    it('keeps the size the box reported, rather than guessing at it', async () => {
      // A video cannot be measured by loading it into an `Image`, and the
      // first attempt here returned a square for a clip that is not one.
      const { fixture, keptCalls } = build(
        filmed({ film: { file: 'a-clip.mp4', frames: 25, width: 768, height: 832 } })
      );
      await ran(fixture);

      expect(keptCalls[0]['width']).toBe(768);
      expect(keptCalls[0]['height']).toBe(832);
    });

    it('plays nothing when the run produced no clip, whatever else it produced', async () => {
      // A depth map is a png and has its own button. Matching on the file's
      // own extension must not turn one into a clip.
      const { fixture, host } = build(filmed({ other: { file: 'a-depth.png' } }));
      await ran(fixture);

      expect(host.querySelector('.atelier-clip')).toBeNull();
    });

    /**
     * The four-and-a-half-hour loss.
     *
     * `filmed` asked for boxes of type `video`, and two kinds of box film.
     * **Scenes** is the other — the one you reach for when you want length,
     * which is why the run that found this took four and a half hours. It
     * wrote `28e867e2-scenes.mp4`, reported success, and the page showed no
     * player and no Keep: nothing was wrong except that nothing looked.
     */
    it('plays a clip filmed by Scenes, not only one filmed by Video', async () => {
      const { fixture, host } = build({
        states: [
          going(),
          done({
            batch: 'a',
            seconds: 16_080,
            produced: {
              film: { file: '28e867e2-scenes.mp4', frames: 145, width: 784, height: 832 },
            },
            saved: [],
          }),
        ],
      });
      const parts = guts(fixture);
      parts.painting.set(aPainting());
      parts.redraw({
        nodes: [
          { id: 'src', type: 'painting', x: 0, y: 0, params: {} },
          { id: 'film', type: 'scenes', x: 0, y: 0, params: {} },
        ],
        edges: [{ from: ['src', 'image'], to: ['film', 'image'] }],
      });
      const running = parts.run();
      await new Promise((settle) => setTimeout(settle, 1100));
      await running;
      fixture.detectChanges();

      const player = at(host, 'clip-28e867e2-scenes.mp4')?.querySelector('video');
      expect(player?.getAttribute('src')).toContain('28e867e2-scenes.mp4');
      // Found, played, and kept on its own — the four-and-a-half-hour loss was
      // a clip written, reported, and never shown.
      expect(at(host, 'clip-28e867e2-scenes.mp4')?.textContent).toContain('Kept');
    });

    it('plays every clip a run filmed, not the first one', async () => {
      // A graph can hold a Video and a Scenes. It returned the first match
      // and stopped, so one of the two was lost the same silent way.
      const { fixture, host } = build({
        states: [
          going(),
          done({
            batch: 'a',
            seconds: 3600,
            produced: {
              film: { file: 'one.mp4', frames: 25 },
              again: { file: 'two.mp4', frames: 25 },
            },
            saved: [],
          }),
        ],
      });
      const parts = guts(fixture);
      parts.painting.set(aPainting());
      parts.redraw({
        nodes: [
          { id: 'src', type: 'painting', x: 0, y: 0, params: {} },
          { id: 'film', type: 'video', x: 0, y: 0, params: {} },
          { id: 'again', type: 'scenes', x: 0, y: 0, params: {} },
        ],
        edges: [{ from: ['src', 'image'], to: ['film', 'image'] }],
      });
      const running = parts.run();
      await new Promise((settle) => setTimeout(settle, 1100));
      await running;
      fixture.detectChanges();

      expect(at(host, 'clip-one.mp4')).not.toBeNull();
      expect(at(host, 'clip-two.mp4')).not.toBeNull();
    });

    it('does not say nothing was kept when there is a clip to keep', async () => {
      // `saved` is pictures and a clip is deliberately not in it, so a run
      // that filmed for four and a half hours ended on "Nothing was kept"
      // with the clip a few lines above it. It read as a run that produced
      // nothing at all.
      const { fixture, host } = build(filmed({ film: { file: 'a-clip.mp4', frames: 25 } }));
      await ran(fixture);

      expect(at(host, 'result')?.textContent).not.toContain('Nothing was kept');
    });
  });

  it('keeps each layer on its own, with no Save button and a Download beside it', async () => {
    // The engine's folder is scratch on one machine, and a run now sends what
    // it made to the bucket the moment it finishes — no press.
    // jsdom fires no image load, so `save`'s `sizeOf` would sit on its
    // five-second guard; the size is not under test here.
    class Blind {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      naturalWidth = 0;
      naturalHeight = 0;
      set src(_url: string) {
        setTimeout(() => this.onerror?.(), 0);
      }
    }
    vi.stubGlobal('Image', Blind);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });

    const { fixture, host, keptCalls } = build({
      states: [done({ batch: 'a', seconds: 2, produced: {}, saved: ['a-girl.png'] })],
    });
    const { running } = await start(fixture);
    await running;
    fixture.detectChanges();

    expect(keptCalls).toHaveLength(1);
    expect(at(host, 'save-a-girl.png')).toBeNull();
    // Download still sits there: a copy can be taken to this machine as well.
    expect(at(host, 'download-a-girl.png')).not.toBeNull();
  });

  it('saves a generated piece with the prompt that painted it', async () => {
    // The prompt lives on the canvas box that ran; a saved result carries it so
    // the piece can later be filmed with the sentence that made it. jsdom fires
    // no image load, so `Image` is stubbed to fail fast rather than sit on
    // `save`'s size guard — the size is not what is under test.
    class Blind {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      naturalWidth = 0;
      naturalHeight = 0;
      set src(_url: string) {
        setTimeout(() => this.onerror?.(), 0);
      }
    }
    vi.stubGlobal('Image', Blind);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });

    const { fixture, keptCalls } = build({
      states: [done({ batch: 'a', seconds: 2, produced: {}, saved: ['a-girl.png'] })],
    });
    const parts = guts(fixture);
    parts.painting.set(aPainting());
    parts.redraw({
      nodes: [{ id: 'g', type: 'find', x: 0, y: 0, params: { prompt: 'goats at sunset' } }],
      edges: [],
    });
    const running = parts.run();
    await new Promise((settle) => setTimeout(settle, 1100));
    await running;
    fixture.detectChanges();

    expect(keptCalls).toHaveLength(1);
    expect(keptCalls[0]['prompt']).toBe('goats at sunset');
  });

  it('shows what has already been kept, which outlives the engine', () => {
    const { host } = build({
      kept: [
        {
          id: 'k1',
          name: 'Rockets win I',
          tokenId: '195',
          kind: 'layer',
          width: 10,
          height: 10,
          bytes: 1,
          created: '',
        },
      ],
    });

    expect(at(host, 'shelf')?.textContent).toContain('Rockets win I');
  });

  it('asks for a kept piece only once it is scrolled to', () => {
    // The shelf used to fetch every piece the moment the page opened, which
    // was nothing when it held a morning's work. The nightly run puts
    // hundreds of layers on it, ten megabytes each, and the page was asking
    // for all of them before anything was on screen.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      }
    );

    const { fetched, host } = build({
      kept: [
        {
          id: 'k1',
          name: 'Rockets win I',
          tokenId: '195',
          kind: 'layer-the-girl',
          width: 2500,
          height: 2500,
          bytes: 10_000_000,
          created: '',
        },
      ],
    });

    // On the shelf, named, and costing nothing until it is looked at.
    expect(at(host, 'shelf')?.textContent).toContain('Rockets win I');
    expect(fetched).toEqual([]);
  });

  it('offers to hand a kept piece over as a file', async () => {
    // The route is behind the guard, so a right-click on the picture saves a
    // blob url with no name and the wrong extension.
    const { host, downloaded } = build({
      kept: [
        {
          id: 'k1',
          name: 'Rockets win I',
          tokenId: '195',
          kind: 'layer',
          width: 1024,
          height: 1086,
          bytes: 1,
          created: '',
        },
      ],
    });

    at(host, 'download-k1')?.click();

    expect(downloaded).toEqual(['k1']);
  });

  it('steps through the shelf with the arrow keys while a piece is full size', async () => {
    // Full size is the browser's own fullscreen on the picture, so the arrows
    // listen on the document and switch it to the next piece's picture — which
    // the shelf may not have drawn yet, so the step fetches and waits for it.
    const fs = vi.fn().mockResolvedValue(undefined);
    (HTMLElement.prototype as unknown as { requestFullscreen: unknown }).requestFullscreen = fs;
    const shelf = (id: string) => ({
      id,
      name: `piece ${id}`,
      tokenId: null,
      kind: 'layer',
      media: 'image/png',
      width: 1024,
      height: 1086,
      bytes: 1,
      created: '',
    });
    const { fixture, host } = build({ kept: [shelf('a'), shelf('b')] });
    fixture.detectChanges();

    guts(fixture).fullSize({ id: 'a' });
    expect(fs).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await new Promise((settle) => setTimeout(settle, 120));

    expect(fs).toHaveBeenCalledTimes(2);
    const shown = fs.mock.instances[1] as HTMLElement;
    expect(shown.closest('[data-media]')?.getAttribute('data-media')).toBe('b');

    delete (HTMLElement.prototype as unknown as { requestFullscreen?: unknown }).requestFullscreen;
    void host;
  });

  describe('typing a token id', () => {
    /**
     * The field is inside the Painting box, so the canvas needs one.
     *
     * And the clock goes back whatever happens: a fake-timer test that
     * throws before restoring it leaves every test after it waiting on a
     * tick that never comes, which once turned four failures into nineteen.
     */
    const withABox = async () => {
      const made = build();
      // The canvas draws a box only for a type the engine has published, and
      // the catalogue arrives on a promise — set before it lands, the node
      // is a type nothing knows and nothing is drawn.
      // A real turn of the loop, not just a stable view: the catalogue is
      // fetched in the constructor and nothing renders a box until it lands.
      await new Promise((settle) => setTimeout(settle, 0));
      made.fixture.detectChanges();
      guts(made.fixture).nodes.set([{ id: 'a', type: 'painting', x: 0, y: 0, params: {} }]);
      made.fixture.detectChanges();
      vi.useFakeTimers();
      return made;
    };

    afterEach(() => vi.useRealTimers());

    const type = (host: HTMLElement, value: string) => {
      const field = at(host, 'token-id') as HTMLInputElement;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    };

    it('fetches on its own once the typing stops', async () => {
      // The Fetch button beside it was a second thing to aim at for an
      // action the field had already described.
      const { fixture, host, wantedByCall } = await withABox();

      type(host, '195');
      expect(wantedByCall).toHaveLength(0);

      await vi.advanceTimersByTimeAsync(SETTLES + 10);
      await fixture.whenStable();

      expect(wantedByCall).toEqual(['web']);
    });

    it('does not fetch what was typed on the way', async () => {
      // 1 and 19 are both paintings. Neither is the one being asked for.
      const { fixture, host, wantedByCall } = await withABox();

      type(host, '1');
      await vi.advanceTimersByTimeAsync(SETTLES / 3);
      type(host, '19');
      await vi.advanceTimersByTimeAsync(SETTLES / 3);
      type(host, '195');
      await vi.advanceTimersByTimeAsync(SETTLES + 10);
      await fixture.whenStable();

      expect(wantedByCall).toHaveLength(1);
    });

    it('does not fetch an empty field', async () => {
      const { fixture, host, wantedByCall } = await withABox();

      type(host, '195');
      await vi.advanceTimersByTimeAsync(SETTLES + 10);
      await fixture.whenStable();
      type(host, '');
      await vi.advanceTimersByTimeAsync(SETTLES + 10);
      await fixture.whenStable();

      expect(wantedByCall).toHaveLength(1);
    });

    it('does not fetch the one it already has', async () => {
      const { fixture, host, wantedByCall } = await withABox();

      type(host, '195');
      await vi.advanceTimersByTimeAsync(SETTLES + 10);
      await fixture.whenStable();
      // Deleting a digit and putting it back is not a new request.
      type(host, '19');
      type(host, '195');
      await vi.advanceTimersByTimeAsync(SETTLES + 10);
      await fixture.whenStable();

      expect(wantedByCall).toHaveLength(1);
    });
  });

  it('works from a kept piece, and forgets the catalogue it did not come from', async () => {
    // What the atelier makes is usually the input to the next thing it makes.
    // The bytes are already here as the thumbnail's own url, so this costs
    // nothing but reading them back — and the token has to go, or Run would
    // offer to fetch a bigger copy of a painting this no longer is.
    const { fixture, host } = build({
      kept: [
        {
          id: 'k1',
          name: 'Rockets win I',
          tokenId: '195',
          kind: 'layer',
          width: 1024,
          height: 1086,
          bytes: 1,
          created: '',
        },
      ],
    });
    // The name of what is chosen is shown inside the Painting box.
    guts(fixture).nodes.set([{ id: 'a', type: 'painting', x: 0, y: 0, params: {} }]);
    fixture.detectChanges();
    guts(fixture).tokenId.set('195');
    const bytes = new Blob(['a picture'], { type: 'image/png' });
    // A plain stand-in rather than a real Response: jsdom's cannot be built
    // from a Blob, and the only thing read off it here is `blob()`.
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      blob: () => Promise.resolve(bytes),
    } as unknown as Response);

    at(host, 'work-from-k1')?.click();
    await new Promise((settle) => setTimeout(settle, 0));
    fixture.detectChanges();

    expect(at(host, 'chosen')?.textContent).toContain('Rockets win I');
    vi.restoreAllMocks();
  });

  /**
   * Continuing a clip, and putting the pieces together.
   *
   * The model holds every frame of a clip in memory at once, so a long clip is
   * not a thing the card can make. A long film is made in pieces — each
   * carrying on from the last frame of the one before — and joined. Both
   * halves of that were missing from the shelf: **Work from this** sent the
   * engine an mp4 and was answered *that file is not an image*, and there was
   * no way to put two kept clips together at all.
   */
  describe('carrying a clip on', () => {
    const aClip = (id: string, over: Record<string, unknown> = {}) => ({
      id,
      name: `clip ${id}`,
      tokenId: null,
      kind: 'clip',
      media: 'video/mp4',
      width: 832,
      height: 480,
      bytes: 1,
      created: '',
      ...over,
    });

    const aPicture = (id: string) => ({
      id,
      name: `picture ${id}`,
      tokenId: null,
      kind: 'layer',
      media: 'image/png',
      width: 1024,
      height: 1086,
      bytes: 1,
      created: '',
    });

    /** Bytes that say which url they came from, so order can be asserted on. */
    const fetchByUrl = () =>
      vi.spyOn(globalThis, 'fetch').mockImplementation((asked: RequestInfo | URL) =>
        Promise.resolve({
          blob: () => Promise.resolve(new Blob([String(asked)], { type: 'video/mp4' })),
        } as unknown as Response)
      );

    const settle = () => new Promise((done) => setTimeout(done, 0));

    afterEach(() => vi.restoreAllMocks());

    it('works from a clip last frame rather than from the file', async () => {
      // The bug this is here for: the mp4 went to the engine as the painting
      // and came back refused, with the whole file uploaded first.
      const { fixture, host, framed } = build({ kept: [aClip('k1')] });
      guts(fixture).nodes.set([{ id: 'a', type: 'painting', x: 0, y: 0, params: {} }]);
      fixture.detectChanges();

      at(host, 'work-from-k1')?.click();
      await settle();
      fixture.detectChanges();

      expect(framed).toEqual(['k1']);
      // Said in the name, because the preview is a still and nothing else on
      // the page says which of the two it is.
      expect(at(host, 'chosen')?.textContent).toContain('last frame');
    });

    it('works from a picture as the file it is', async () => {
      // The other side of the same branch: a png is already a painting and
      // decoding it as a video would be absurd.
      const { fixture, host, framed } = build({ kept: [aPicture('k1')] });
      guts(fixture).nodes.set([{ id: 'a', type: 'painting', x: 0, y: 0, params: {} }]);
      fixture.detectChanges();
      fetchByUrl();

      at(host, 'work-from-k1')?.click();
      await settle();
      fixture.detectChanges();

      expect(framed).toEqual([]);
      expect(at(host, 'chosen')?.textContent).not.toContain('last frame');
    });

    it('offers joining on clips and not on pictures', async () => {
      const { host } = build({ kept: [aClip('k1'), aPicture('k2')] });
      expect(at(host, 'pick-k1')).not.toBeNull();
      // A picked picture would be a thing to explain.
      expect(at(host, 'pick-k2')).toBeNull();
    });

    it('joins the picked clips in the order they were picked', async () => {
      // The order is the film. Two clips joined the other way round are a
      // different clip, which is why the picking is a list and not a set.
      const { fixture, host, joined, keptCalls } = build({
        kept: [aClip('k1'), aClip('k2')],
      });
      fetchByUrl();

      at(host, 'pick-k2')?.click();
      fixture.detectChanges();
      at(host, 'pick-k1')?.click();
      fixture.detectChanges();

      at(host, 'join-picked')?.click();
      await settle();
      fixture.detectChanges();

      expect(joined.length).toBe(1);
      expect(await Promise.all(joined[0].clips.map((clip) => clip.text()))).toEqual([
        'blob:fake/k2',
        'blob:fake/k1',
      ]);
      // Kept through the same route everything else is kept through, so the
      // result is a piece like any other and can be picked again.
      expect(keptCalls.at(-1)).toMatchObject({ kind: 'joined', media: 'video/mp4' });
    });

    it('joins at the first clip shape', async () => {
      // ffmpeg concat refuses inputs that disagree about their size, and two
      // clips off the shelf have no reason to agree — one was cropped to 9:16
      // and the next was left alone.
      const { fixture, host, joined } = build({
        kept: [aClip('k1'), aClip('k2', { width: 480, height: 832 })],
      });
      fetchByUrl();

      at(host, 'pick-k2')?.click();
      fixture.detectChanges();
      at(host, 'pick-k1')?.click();
      fixture.detectChanges();
      at(host, 'join-picked')?.click();
      await settle();

      expect(joined[0]).toMatchObject({ width: 480, height: 832 });
    });

    it('will not join one clip, and says to pick another', async () => {
      const { fixture, host } = build({ kept: [aClip('k1'), aClip('k2')] });

      at(host, 'pick-k1')?.click();
      fixture.detectChanges();

      expect((at(host, 'join-picked') as HTMLButtonElement).disabled).toBe(true);
      expect(at(host, 'joining')?.textContent).toContain('Pick another');
    });

    it('will not join while the engine is unreachable', async () => {
      // ffmpeg is on the engine, and the engine is a program on his machine
      // that is usually not running.
      const { fixture, host } = build({ kept: [aClip('k1'), aClip('k2')], unreachable: true });

      at(host, 'pick-k1')?.click();
      fixture.detectChanges();
      at(host, 'pick-k2')?.click();
      fixture.detectChanges();

      expect((at(host, 'join-picked') as HTMLButtonElement).disabled).toBe(true);
    });

    it('says the engine own words when a join is refused', async () => {
      // It is the thing that knows a pair was refused for its shape rather
      // than for being one clip.
      const { fixture, host } = build({
        kept: [aClip('k1'), aClip('k2')],
        onJoin: () => Promise.reject(new Error('ffmpeg refused the clips: no such filter')),
      });
      fetchByUrl();

      at(host, 'pick-k1')?.click();
      fixture.detectChanges();
      at(host, 'pick-k2')?.click();
      fixture.detectChanges();
      at(host, 'join-picked')?.click();
      await settle();
      fixture.detectChanges();

      expect(host.textContent).toContain('no such filter');
    });

    it('forgets the picking once the clips are joined', async () => {
      // The result is on the shelf and is the thing to carry on from; leaving
      // its parts picked offers to join them to it again.
      const { fixture, host } = build({ kept: [aClip('k1'), aClip('k2')] });
      fetchByUrl();

      at(host, 'pick-k1')?.click();
      fixture.detectChanges();
      at(host, 'pick-k2')?.click();
      fixture.detectChanges();
      at(host, 'join-picked')?.click();
      await settle();
      fixture.detectChanges();

      expect(at(host, 'joining')).toBeNull();
    });
  });

  it('shows a kept piece at the size of the screen', () => {
    // The browser's own fullscreen: one call, Escape leaves it, and a clip
    // keeps its controls. A thumbnail is not enough to judge a render by.
    const { host } = build({
      kept: [
        {
          id: 'k1',
          name: 'Rockets win I',
          tokenId: '195',
          kind: 'layer',
          width: 1024,
          height: 1086,
          bytes: 1,
          created: '',
        },
      ],
    });
    const media = host.querySelector('[data-media="k1"] img') as HTMLElement;
    const asked = vi.fn().mockResolvedValue(undefined);
    media.requestFullscreen = asked;

    at(host, 'full-size-k1')?.click();

    expect(asked).toHaveBeenCalled();
  });

  /**
   * The way back to a finished run.
   *
   * A Scenes clip that took four and a half hours was written, reported, and
   * never shown. The file was on the disk the whole time with no route to it
   * from the page that had asked for it — and there is none either for a run
   * whose page was reloaded, which is the same loss with an ordinary cause.
   */
  describe('what the engine still has', () => {
    const aClipOnDisk = {
      file: '28e867e2-scenes.mp4',
      bytes: 5_353_076,
      when: 1_793_127_364,
      media: 'video/mp4',
    };

    const settle = () => new Promise((done) => setTimeout(done, 0));

    afterEach(() => vi.restoreAllMocks());

    it('does not ask until it is asked', async () => {
      // The engine is usually not running, and a page that reaches for it on
      // every visit is a page that fails on every visit.
      const { host } = build({ stillHere: [aClipOnDisk] });

      expect(at(host, 'look-on-disk')).not.toBeNull();
      expect(at(host, 'recover-28e867e2-scenes.mp4')).toBeNull();
    });

    it('will not ask while the engine is unreachable, and says why', async () => {
      const { host } = build({ stillHere: [aClipOnDisk], unreachable: true });

      expect((at(host, 'look-on-disk') as HTMLButtonElement).disabled).toBe(true);
      expect(at(host, 'on-disk')?.textContent).toContain('engine is not running');
    });

    it('plays what it finds, so the right one can be told from five others', async () => {
      const { fixture, host } = build({ stillHere: [aClipOnDisk] });

      at(host, 'look-on-disk')?.click();
      await settle();
      fixture.detectChanges();

      const player = at(host, 'on-disk')?.querySelector('video');
      expect(player?.getAttribute('src')).toContain('28e867e2-scenes.mp4');
      expect(player?.getAttribute('preload')).toBe('metadata');
    });

    /**
     * A decoder, since jsdom has none.
     *
     * Only `video`: everything else is made by the real `createElement`, so
     * Angular's own rendering is untouched. The element is a real jsdom video
     * with its dimensions defined and the one event the reader waits for
     * fired, because nothing in jsdom will ever fire it.
     */
    const decoding = (size = { width: 784, height: 832 }) => {
      const real = document.createElement.bind(document);
      vi.spyOn(document, 'createElement').mockImplementation(((what: string) => {
        if (what !== 'video') return real(what);
        const video = real('video');
        Object.defineProperty(video, 'videoWidth', { value: size.width });
        Object.defineProperty(video, 'videoHeight', { value: size.height });
        const was = video.addEventListener.bind(video);
        video.addEventListener = ((named: string, call: EventListener, how?: never) => {
          was(named, call, how);
          if (named === 'loadedmetadata') {
            setTimeout(() => video.dispatchEvent(new Event('loadedmetadata')), 0);
          }
        }) as typeof video.addEventListener;
        return video;
      }) as never);
    };

    it('keeps one, measuring the clip because no box reported its shape', async () => {
      // The run it belonged to is over, so there is nothing left to ask. The
      // shelf needs the size to say which copy of the painting it came from.
      const { fixture, host, keptCalls } = build({
        stillHere: [aClipOnDisk],
        layerType: 'video/mp4',
      });

      at(host, 'look-on-disk')?.click();
      await settle();
      fixture.detectChanges();

      decoding();
      at(host, 'recover-28e867e2-scenes.mp4')?.click();
      await settle();
      await settle();

      expect(keptCalls).toHaveLength(1);
      expect(keptCalls[0]).toMatchObject({
        kind: 'clip',
        media: 'video/mp4',
        width: 784,
        height: 832,
      });
    });

    it('files it under what the painting is called, not the line under the preview', async () => {
      // `chosen` carries the size and whether the original was reduced, which
      // is the right line to read under a picture and the wrong name for an
      // asset: every piece kept off a catalogue painting was called "Rockets
      // win I · 1024×1086". Nobody noticed while there were a dozen; a night
      // of cutting writes hundreds.
      // jsdom loads no image, so `sizeOf` would neither succeed nor fail and
      // the save would sit on its five-second guard. The size is not what is
      // being tested.
      class Blind {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        naturalWidth = 0;
        naturalHeight = 0;
        set src(_url: string) {
          setTimeout(() => this.onerror?.(), 0);
        }
      }
      // On the global rather than on `window`: the component resolves `Image`
      // as a free identifier, and in this environment the two are not the
      // same property.
      vi.stubGlobal('Image', Blind);
      onTestFinished(() => {
        vi.unstubAllGlobals();
      });

      const { fixture, host, keptCalls } = build({
        stillHere: [{ file: 'a1b2c3d4-the-girl.png', bytes: 2048, when: 1, media: 'image/png' }],
      });
      // The field is inside the Painting box, so the canvas needs one, and the
      // box is only drawn once the engine's node types have landed.
      await settle();
      fixture.detectChanges();
      guts(fixture).nodes.set([{ id: 'a', type: 'painting', x: 0, y: 0, params: {} }]);
      fixture.detectChanges();

      const field = at(host, 'token-id') as HTMLInputElement;
      field.value = '195';
      field.dispatchEvent(new Event('input'));
      // Enter rather than waiting out the debounce: pressing it is the
      // decision, and this test is not about the debounce.
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await settle();
      fixture.detectChanges();

      at(host, 'look-on-disk')?.click();
      await settle();
      fixture.detectChanges();

      expect(at(host, 'chosen')?.textContent).toContain('Rockets win I');
      expect(at(host, 'recover-a1b2c3d4-the-girl.png')).not.toBeNull();
      at(host, 'recover-a1b2c3d4-the-girl.png')?.click();
      await settle();
      await settle();
      await settle();

      expect(keptCalls).toHaveLength(1);
      expect(keptCalls[0]['name']).toBe('Rockets win I');
      expect(keptCalls[0]['kind']).toBe('layer-the-girl');
    });

    it('says the folder is empty rather than showing an empty list', async () => {
      const { fixture, host } = build({ stillHere: [] });

      at(host, 'look-on-disk')?.click();
      await settle();
      fixture.detectChanges();

      expect(at(host, 'on-disk')?.textContent).toContain('nothing left');
    });

    it('says why when the engine would not answer', async () => {
      const { fixture, host } = build({
        onDisk: () => Promise.reject(new Error('the engine answered 500')),
      });

      at(host, 'look-on-disk')?.click();
      await settle();
      fixture.detectChanges();

      expect(at(host, 'failure')?.textContent).toContain('answered 500');
    });
  });

  it('says which copy of the painting each kept thing was made from', () => {
    // Two runs of the same graph are indistinguishable in a thumbnail and
    // only one of them is the size worth keeping.
    const piece = {
      id: 'k1',
      name: 'Rockets win I',
      tokenId: '195',
      kind: 'layer',
      bytes: 1,
      created: '',
    };
    const { host } = build({
      kept: [
        { ...piece, width: 1024, height: 1086 },
        { ...piece, id: 'k2', width: 3000, height: 3180 },
      ],
    });

    expect(at(host, 'quality-k1')?.textContent?.trim()).toBe('web');
    expect(at(host, 'quality-k2')?.textContent?.trim()).toBe('high');
  });

  it('brings a graph back after a reload, because drawing one is work', () => {
    const { fixture } = build({
      stored: JSON.stringify({
        nodes: [{ id: 'kept', type: 'find', x: 10, y: 20, params: {} }],
        edges: [],
      }),
    });

    expect(guts(fixture).nodes()).toHaveLength(1);
  });

  it('starts empty rather than throwing when what was stored is nonsense', () => {
    // A private window, blocked storage, or something an older version wrote.
    const { fixture } = build({ stored: 'not json at all' });

    expect(guts(fixture).nodes()).toEqual([]);
  });

  describe('the ready-made flows', () => {
    const A_FLOW: FlowDef = {
      key: 'change-a-part',
      label: 'Change one part',
      blurb: 'Finds a thing by name, then changes only that.',
      about: 'The whole reason to bother with a mask.\n\nTwo things to set.',
      nodes: [
        { at: 'painting', type: 'painting', params: {}, column: 0, row: 0 },
        { at: 'find', type: 'find', params: { phrase: 'a girl' }, column: 1, row: 0 },
      ],
      edges: [['painting', 'image', 'find', 'image']],
    };

    it('arrive with the engine, rather than at the next reload', async () => {
      // The box that offers them went on showing the line for starting the
      // engine by hand, to an engine that had just been started: the switch
      // fetched the palette and not these, and only F5 put it right.
      const { fixture, host, unreachable } = build({
        flows: [A_FLOW],
        unreachable: true,
        // Starting it is what makes it answer, so the stub answers from then.
        onStart: () => {
          unreachable.set(false);
          return Promise.resolve();
        },
      });
      await drained();
      fixture.detectChanges();
      // Nothing from the engine yet, because there was no engine to ask.
      expect(at(host, 'flow-change-a-part')).toBeNull();

      await guts(fixture).toggleEngine();
      await drained();
      fixture.detectChanges();

      expect(at(host, 'flow-change-a-part')).not.toBeNull();
      expect(at(host, 'no-flows')).toBeNull();
    });

    it('offers the flows the engine published, not a list of its own', async () => {
      // The same promise the palette makes: a flow added to the engine is a
      // button here, with the site untouched.
      const { fixture, host } = build({ flows: [A_FLOW] });
      await drained();
      fixture.detectChanges();

      expect(at(host, 'flow-change-a-part')?.textContent).toContain('Change one part');
    });

    it('keeps the ready-made flows collapsed until the heading is clicked', async () => {
      // The canvas is the work; the flows are a drawer opened when one is wanted.
      const { fixture, host } = build({ flows: [A_FLOW] });
      await drained();
      fixture.detectChanges();

      expect((at(host, 'flow-body') as HTMLElement).hidden).toBe(true);
      expect(at(host, 'flows-toggle')?.getAttribute('aria-expanded')).toBe('false');

      at(host, 'flows-toggle')?.click();
      fixture.detectChanges();

      expect((at(host, 'flow-body') as HTMLElement).hidden).toBe(false);
      expect(at(host, 'flows-toggle')?.getAttribute('aria-expanded')).toBe('true');
    });

    it('shows no flows at all against an engine that has none', async () => {
      // An older engine on the machine he happens to be at. Not an error.
      const { fixture, host } = build({ flows: [] });
      await drained();
      fixture.detectChanges();

      expect(at(host, 'flows')).toBeNull();
    });

    it('says why the row is missing, rather than leaving the page silent', async () => {
      // The row was hidden for a week on the one machine that has an engine,
      // because the process in memory predated the flows. Quiet about an old
      // engine reads as a feature that does not exist.
      const { fixture, host } = build({ flows: [] });
      await drained();
      fixture.detectChanges();

      const said = at(host, 'no-flows');
      expect(said?.textContent).toContain('it was started before they existed');
      expect(said?.textContent).toContain('uvicorn engine.service:app');
      // With the folder to run it from, because the virtualenv and the module
      // are both relative to it and a console opens wherever it opens.
      expect(said?.textContent).toContain('cd C:');
      expect(said?.textContent).toContain('atelier-engine');
    });

    it('draws the whole graph, wired, when one is pressed', async () => {
      const { fixture, host } = build({ flows: [A_FLOW] });
      await drained();
      fixture.detectChanges();

      at(host, 'flow-change-a-part')?.click();
      fixture.detectChanges();

      const drawn = guts(fixture);
      expect(drawn.nodes()).toHaveLength(2);
      expect(drawn.edges()).toHaveLength(1);
    });

    it('leaves a gap between the columns, rather than drawing one box on the next', async () => {
      // The spacing here was a copy of a box width the canvas had grown out
      // of — stepped 280 apart and drawn 260 wide, so the generous gutter the
      // comment promised was 20px. Asserted against the canvas's own width
      // so the two cannot drift apart again.
      const { fixture, host } = build({ flows: [A_FLOW] });
      await drained();
      fixture.detectChanges();

      at(host, 'flow-change-a-part')?.click();
      fixture.detectChanges();

      // The gutter, not just "they do not touch": at 280 apart they did not
      // touch either, by 20px.
      const [first, second] = guts(fixture).nodes() as { x: number }[];
      expect(second.x - first.x - NODE_WIDTH).toBe(70);
    });

    it('fills in every setting the flow did not mention', async () => {
      // A flow sets the two or three settings it is about. The rest ran
      // correctly — the engine fills a missing one with its default — and drew
      // an empty box, so the number about to be used was the one thing not
      // written anywhere he could see it.
      const { fixture, host } = build({ flows: [A_FLOW] });
      await drained();
      fixture.detectChanges();

      at(host, 'flow-change-a-part')?.click();
      fixture.detectChanges();

      const found = guts(fixture)
        .nodes()
        .find((node) => (node as { type: string }).type === 'find') as {
        params: Record<string, unknown>;
      };
      // "a girl" is the flow's own; the threshold is the catalogue's.
      expect(found.params['phrase']).toBe('a girl');
      expect(found.params['threshold']).toBe(0.25);
    });

    it('joins the wires to the boxes it actually drew', async () => {
      // The ids in a flow are readable and made unique on the way in, so a
      // wire naming the id from the flow would join nothing — which is the
      // exact error a flow exists to prevent.
      const { fixture, host } = build({ flows: [A_FLOW] });
      await drained();
      fixture.detectChanges();

      at(host, 'flow-change-a-part')?.click();
      fixture.detectChanges();

      const drawn = guts(fixture);
      const ids = new Set(drawn.nodes().map((node) => (node as { id: string }).id));
      for (const edge of drawn.edges() as { from: [string, string]; to: [string, string] }[]) {
        expect(ids.has(edge.from[0])).toBe(true);
        expect(ids.has(edge.to[0])).toBe(true);
      }
    });

    it('gives two flows in a row ids that cannot collide', async () => {
      const { fixture, host } = build({ flows: [A_FLOW] });
      await drained();
      fixture.detectChanges();

      at(host, 'flow-change-a-part')?.click();
      fixture.detectChanges();
      const first = (guts(fixture).nodes()[0] as { id: string }).id;

      at(host, 'flow-change-a-part')?.click();
      fixture.detectChanges();
      const second = (guts(fixture).nodes()[0] as { id: string }).id;

      expect(second).not.toBe(first);
    });

    it('carries the settings the flow chose', async () => {
      const { fixture, host } = build({ flows: [A_FLOW] });
      await drained();
      fixture.detectChanges();

      at(host, 'flow-change-a-part')?.click();
      fixture.detectChanges();

      const find = guts(fixture).nodes()[1] as { params: Record<string, unknown> };
      expect(find.params['phrase']).toBe('a girl');
    });

    it('replaces the canvas rather than piling a second graph onto it', async () => {
      // Merging leaves boxes on top of each other and wires going nowhere.
      const { fixture, host } = build({
        flows: [A_FLOW],
        stored: JSON.stringify({
          nodes: [{ id: 'old', type: 'find', x: 10, y: 20, params: {} }],
          edges: [],
        }),
      });
      await drained();
      fixture.detectChanges();

      at(host, 'flow-change-a-part')?.click();
      fixture.detectChanges();

      const ids = guts(fixture)
        .nodes()
        .map((node) => (node as { id: string }).id);
      expect(ids).not.toContain('old');
    });

    it('explains a flow on asking, in paragraphs', async () => {
      const { fixture, host } = build({ flows: [A_FLOW] });
      await drained();
      fixture.detectChanges();

      at(host, 'why-change-a-part')?.click();
      fixture.detectChanges();

      const said = at(host, 'flow-about');
      expect(said?.querySelectorAll('p')).toHaveLength(2);
      expect(said?.textContent).toContain('bother with a mask');
    });

    it('survives an engine too old to send an explanation', async () => {
      // This page can be newer than the engine on the machine it is talking
      // to, and it crashed once against an engine that predated a field.
      const { fixture, host } = build({
        flows: [{ ...A_FLOW, about: undefined as unknown as string }],
      });
      await drained();
      fixture.detectChanges();

      at(host, 'why-change-a-part')?.click();
      fixture.detectChanges();

      expect(at(host, 'flow-about')).not.toBeNull();
    });
  });

  /**
   * Which copy of the painting a run uses.
   *
   * A graph takes minutes, and what goes in decides what comes out at the same
   * size: a first attempt is asking whether the instruction is right, which the
   * small copy answers in a fraction of the time. So the fetch takes the web
   * copy and Run asks before it spends the afternoon.
   */
  describe('choosing a quality', () => {
    // Built from the same harness as the rest of the file.
    const ready = async () => {
      const made = build();
      const { fixture } = made;
      guts(fixture).tokenId.set('195');
      await guts(fixture).byId();
      guts(fixture).nodes.set([{ id: 'a', type: 'painting', x: 0, y: 0, params: {} }]);
      fixture.detectChanges();
      return made;
    };

    it('fetches the web copy when a token id is typed', async () => {
      const { wantedByCall } = await ready();

      expect(wantedByCall).toEqual(['web']);
    });

    it('asks which copy instead of running, when the painting came from the catalogue', async () => {
      const { fixture, host, did } = await ready();

      at(host, 'run')?.click();
      fixture.detectChanges();

      expect(at(host, 'which-copy')).not.toBeNull();
      expect(did).not.toContain('graph');
    });

    it('runs on what is loaded when the web copy is chosen', async () => {
      const { fixture, wantedByCall } = await ready();

      await guts(fixture).run('web');

      // One fetch, the one that loaded the preview. Nothing downloaded again.
      expect(wantedByCall).toEqual(['web']);
    });

    it('fetches the big copy first when the high quality is chosen', async () => {
      const { fixture, wantedByCall } = await ready();

      await guts(fixture).run('high');

      expect(wantedByCall).toEqual(['web', 'high']);
      expect(guts(fixture).at()).toBe('high');
    });

    it('does not fetch twice for a second high-quality run', async () => {
      const { fixture, wantedByCall } = await ready();

      await guts(fixture).run('high');
      await guts(fixture).run('high');

      expect(wantedByCall).toEqual(['web', 'high']);
    });

    it('runs straight away when the graph has no Painting box', async () => {
      // A Generate makes a picture from nothing. The last-loaded catalogue
      // painting is still remembered, but this graph does not use it, so there
      // is no copy to choose between.
      const { fixture, host } = await ready();
      guts(fixture).nodes.set([{ id: 'g', type: 'generate', x: 0, y: 0, params: {} }]);
      fixture.detectChanges();

      at(host, 'run')?.click();
      fixture.detectChanges();

      expect(at(host, 'which-copy')).toBeNull();
    });

    it('runs straight away for a file he chose himself', async () => {
      // There is no bigger copy of his own file to go and get, so asking would
      // be offering something that cannot be done.
      const { fixture, host } = build();
      guts(fixture).painting.set(aPainting());
      guts(fixture).nodes.set([{ id: 'a', type: 'painting', x: 0, y: 0, params: {} }]);
      fixture.detectChanges();

      at(host, 'run')?.click();
      fixture.detectChanges();

      expect(at(host, 'which-copy')).toBeNull();
    });
  });
});

/**
 * The clock on the line that says what the run is doing.
 *
 * The engine's own only moves when a node does, so the forty seconds Fill
 * behind spends loading its model all read "1m 11s" — a page that is working
 * looking exactly like a page that has hung.
 */
describe('how long the run has been going', () => {
  const first = { at: 10_000, seconds: 71 };

  it('keeps counting while the engine says the same thing', () => {
    expect(ticking(71, first, 10_000 + 40_000)).toBe(111);
  });

  it('takes the engine’s figure where that one is further on', () => {
    // A page opened onto a run already under way: two seconds of watching
    // against a run the engine has been at for ten minutes.
    expect(ticking(600, { at: 10_000, seconds: 0 }, 10_000 + 2_000)).toBe(600);
  });
});
