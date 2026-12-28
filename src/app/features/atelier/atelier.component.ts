import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnDestroy,
  signal,
} from '@angular/core';
import { CommandHintComponent } from '@shared/components/command-hint/command-hint.component';
import { LocalEngineDownComponent } from '@shared/components/local-engine-down/local-engine-down.component';
import { LazyLoadDirective } from '@shared/directives/lazy-load.directive';
import { AskService } from '@shared/services/ask.service';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { BrushOverlayComponent, readMarks, type Marks } from './brush-overlay.component';
import { ComposeOverlayComponent } from './compose-overlay.component';
import { elapsed } from '@domain/generative/elapsed';
import { CataloguePaintingService, type Wanted } from './catalogue-painting.service';
import { FlowRowComponent } from './flow-row.component';
import { KeptService, type KeptPiece } from './kept.service';
import { kindOf } from './kind-of';
import { clipSize } from './last-frame';
import { ParallaxPreviewComponent } from './parallax-preview.component';
import { SketchPreviewComponent } from './sketch-preview.component';
import {
  AtelierEngineService,
  type FlowDef,
  type GraphRun,
  type JobState,
  type NodeTypeDef,
  type StillHere,
} from './engine.service';
import {
  NodeCanvasComponent,
  // How far apart a flow's boxes are placed, in the canvas's own pixels: the
  // same spacing the palette uses when a box is added by hand, wider than a
  // box, because the first attempt stepped them 60px apart and each one
  // buried the last. Taken from the canvas rather than typed here, where it
  // was a stale copy of a width the canvas had already grown out of.
  NODE_WIDTH,
  type Drawn,
  type GraphEdge,
  type GraphNode,
} from './node-canvas.component';

/** Where a graph is kept between visits. The browser's, not the engine's. */
const SAVED = 'juanmamoreno.atelier.graph';

/**
 * The largest an Enlarge may make a picture, enforced here in the page and not in
 * the engine. The engine can make bigger and we may want that one day; the limit
 * is that the backend save goes through Cloud Run, which refuses a request body
 * over 32 MiB, and a picture past ~2560² as PNG crosses it — so a bigger enlarge
 * generates and downloads fine but cannot be saved. Capped where the save is.
 * shortcut: a flat pixel cap, not the real 32 MiB; lift it when the save no
 * longer goes through Cloud Run (a signed-URL upload straight to the bucket).
 */
const MAX_ENLARGE = 2560;

/**
 * The multiplier a bulk Enlarge uses, fixed rather than offered. One step up is
 * the common case — a cut layer at web size to something worth keeping — and a
 * batch is not the place to fine-tune a scale per piece; the single Enlarge box
 * on the canvas is there for that. A piece whose result would clear the
 * {@link MAX_ENLARGE} save cap is skipped rather than shrunk to fit.
 */
const BULK_ENLARGE_SCALE = 2;

/**
 * How long each clip in a bulk Film is, in seconds. The shortest the video node
 * allows — a batch of films is minutes a clip and a long one is minutes more, so
 * the batch takes the quick end and the single Film box is there for a longer one.
 */
const BULK_FILM_SECONDS = 3;

/**
 * The motion a bulk Film gives a picture that carries no prompt of its own — a
 * layer the night cut from a real painting was never generated from a sentence.
 * Subject-agnostic on purpose: it moves any picture without describing it. The
 * Film-it node's own default.
 */
const AMBIENT_MOTION = 'the light shifts slowly, dust drifts';

/**
 * A 1×1 PNG, sent as the painting for a graph that uses none — a bare Generate.
 *
 * shortcut: the engine's `/graph` still requires an image field even when no
 * box reads it. Drop this and send nothing once `/graph` makes image optional.
 */
const blankPainting = (): Blob => {
  const png =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  return new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' });
};

/**
 * How long the run has been going, for the line that says so.
 *
 * The engine's clock only moves when a node does. Fill behind spent forty
 * seconds loading its model and the page said "1m 11s" for all forty of
 * them — which is exactly the moment somebody is watching it, and a frozen
 * number is how a page that is working looks like a page that has hung. So
 * the page keeps its own clock from the first answer it got, and shows
 * whichever is further on: the engine's still wins where this page attached
 * to a run already under way.
 */
export const ticking = (
  said: number,
  first: { at: number; seconds: number },
  now: number
): number => Math.max(said, first.seconds + (now - first.at) / 1000);

/**
 * How long typing has to stop before a token id is fetched, in milliseconds.
 *
 * Long enough that nobody fetches painting 1 and then 19 on the way to 195,
 * short enough that it does not feel like nothing is happening. The button it
 * replaced was a second thing to aim at for an action the field had already
 * described.
 */
export const SETTLES = 700;

/**
 * How many unanswered questions about a run end the watching.
 *
 * Three, a second apart. One dropped request over an eighteen-minute edit is a
 * blip; three in a row is the engine having gone, which is worth saying.
 */
export const UNANSWERED_BEFORE_GIVING_UP = 3;

/**
 * What to paste into a console to start the engine by hand.
 *
 * The `cd` is in it because the command is useless without one: the
 * virtualenv and the module are both relative to the engine's folder, and a
 * console opens wherever it opens. It is an absolute path on his machine,
 * which is the only machine this page is of any use on — the route is behind
 * the admin guard, the engine listens on loopback, and a path to a folder
 * that does not exist anywhere else is not a thing worth hiding.
 *
 * Shown in two places and written once, because the two used to be two
 * strings and only one of them ever got corrected.
 */
export const START_BY_HAND = [
  String.raw`cd C:\Users\User\Projects\juanmamoreno\atelier-engine`,
  String.raw`.venv\Scripts\python -m uvicorn engine.service:app --host 127.0.0.1 --port 7860`,
].join('\n');

/**
 * Cutting and changing a painting, with the models running on this machine.
 *
 * **This page does nothing without the local engine**, a Python service started
 * by hand in `atelier-engine/`. It is not a web page that happens to be slow
 * when a backend is down — it is a front end for a process on this computer,
 * and opened from anywhere else it can only say so. That is why the first thing
 * it draws is whether the engine answered.
 *
 * **It knows the name of no node.** The palette and every control on every box
 * come from `GET /nodes`, so a capability added to the engine appears here
 * without this file changing or the site being released.
 *
 * Nothing it makes is saved anywhere but the engine's own folder until he does
 * something else with it.
 */
@Component({
  selector: 'app-atelier',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BrushOverlayComponent,
    CommandHintComponent,
    ComposeOverlayComponent,
    FlowRowComponent,
    LazyLoadDirective,
    LocalEngineDownComponent,
    MatIconModule,
    MatTooltipModule,
    NodeCanvasComponent,
    ParallaxPreviewComponent,
    SketchPreviewComponent,
  ],
  templateUrl: './atelier.component.html',
  // Two, because the on/off switch is its own widget and says nothing
  // about the rest of the page.
  styleUrls: ['./atelier.component.scss', './atelier-switch.scss'],
})
export class AtelierComponent implements OnDestroy {
  protected readonly engine = inject(AtelierEngineService);
  private readonly catalogueImages = inject(CataloguePaintingService);
  protected readonly kept = inject(KeptService);
  private readonly route = inject(ActivatedRoute);
  private readonly ask = inject(AskService);

  protected readonly painting = signal<Blob | null>(null);
  /**
   * The loaded painting's pixel size, for the Enlarge cap below. Null until one
   * is loaded, or when its size could not be read (a clip).
   */
  protected readonly paintingSize = signal<{ width: number; height: number } | null>(null);
  protected readonly preview = signal<string | null>(null);
  /** What the chosen painting is, for the line under the preview. */
  protected readonly chosen = signal<string | null>(null);
  /**
   * What the painting is called, without the line's arithmetic.
   *
   * `chosen` is written for the preview and carries the size and whether the
   * original was reduced — which is the right line to read under a picture and
   * the wrong name to file an asset under. Every piece kept off a catalogue
   * painting was called "Painting 202 · 2500×1875 · reduced to the medium
   * size", which nobody noticed while there were a dozen of them.
   */
  protected readonly called = signal<string | null>(null);
  protected readonly tokenId = signal('');

  /**
   * The token id the painting on the canvas came from, when it came from one.
   *
   * Null for a file he chose himself: there is no larger copy of that to go
   * and get, and Run should not offer what it cannot do.
   */
  protected readonly fromCatalogue = signal<string | null>(null);

  /** Which copy is loaded, so the page can say what a run would use. */
  protected readonly at = signal<Wanted | null>(null);

  /** Whether Run is asking which copy to use rather than running. */
  protected readonly choosing = signal(false);
  protected readonly fetching = signal(false);
  /** The Brush node whose marks are being drawn, if any. */
  protected readonly marking = signal<GraphNode | null>(null);
  /** The Compose node whose pieces are being laid out, if any. */
  protected readonly arranging = signal<GraphNode | null>(null);
  /**
   * The picture the last arrangement made, waiting for a Run.
   *
   * Held here rather than on the node because a node is json that gets saved
   * and reloaded, and this is three megabytes of png. It is remade whenever
   * the box is opened and closed, and a graph reloaded from storage asks for
   * it again — which is the honest behaviour: the shelf may have changed
   * under it since.
   */
  protected readonly composition = signal<Blob | null>(null);
  /** The depth map being looked at, as a url, while the painting moves. */
  protected readonly moving = signal<string | null>(null);

  protected readonly catalogue = signal<NodeTypeDef[]>([]);
  /** The ready-made graphs the engine offers. */
  protected readonly flows = signal<FlowDef[]>([]);
  protected readonly nodes = signal<GraphNode[]>([]);
  protected readonly edges = signal<GraphEdge[]>([]);
  /** Counted up to ask the canvas to show all of what was just dropped on it. */
  protected readonly fitting = signal(0);

  protected readonly busy = signal(false);
  /** The run in flight, as the engine last described it. */
  protected readonly job = signal<JobState | null>(null);
  protected readonly failure = signal<string | null>(null);
  protected readonly result = signal<GraphRun | null>(null);

  /**
   * Boxes with a required port and nothing joined to it.
   *
   * Checked here rather than left to the engine. It does refuse, accurately —
   * "'isolate-wvpp5' (Isolate) has nothing joined to: image" — but that
   * arrives after a round trip and reads like the model failed to find
   * something, when in fact a wire is missing. Isolate wants the painting as
   * well as the box, and joining only the box is the easy mistake.
   */
  protected readonly unjoined = computed(() => {
    const kinds = new Map(this.catalogue().map((type) => [type.key, type]));
    const wires = this.edges();
    const wanted: string[] = [];

    for (const node of this.nodes()) {
      const type = kinds.get(node.type);
      if (!type) continue;
      const missing = type.inputs
        .filter(
          (port) =>
            !port.optional &&
            !wires.some((edge) => edge.to[0] === node.id && edge.to[1] === port.name)
        )
        .map((port) => port.name);
      if (missing.length) wanted.push(`${type.label} needs ${missing.join(' and ')}`);
    }
    return wanted;
  });

  /**
   * Whether the graph uses the uploaded painting at all. Only the Painting box
   * does; a bare Generate (text to image) needs none, so Run must not demand
   * one. Keyed off the box being present, which is how the painting enters a
   * graph in the first place.
   */
  protected readonly needsPainting = computed(() =>
    this.nodes().some((node) => node.type === 'painting')
  );

  /**
   * The pixel size an Enlarge on the canvas would make, if that is over the cap,
   * else null. Reads the painting's size against each Enlarge node's scale — the
   * common Painting→Enlarge wiring, which is how a piece is taken up a size at a
   * time. Null when nothing is loaded or there is no Enlarge, so it blocks only
   * the one case it must.
   */
  protected readonly enlargeTooBig = computed<number | null>(() => {
    const size = this.paintingSize();
    if (!size) return null;
    const bigIn = Math.max(size.width, size.height);
    let worst = 0;
    for (const node of this.nodes()) {
      if (node.type !== 'enlarge') continue;
      worst = Math.max(worst, Math.round(bigIn * (Number(node.params['scale']) || 1)));
    }
    return worst > MAX_ENLARGE ? worst : null;
  });

  protected readonly ready = computed(
    () =>
      !this.busy() &&
      !this.engine.unreachable() &&
      (!this.needsPainting() || this.painting() !== null) &&
      this.nodes().length > 0 &&
      this.unjoined().length === 0 &&
      this.enlargeTooBig() === null
  );

  /**
   * Why Run is disabled, said in red before the click rather than leaving the
   * button dead with no reason. Null when it is ready, or busy — the button
   * already reads "Running…" then. The checks mirror `ready()` above, in the
   * order a person would fix them.
   */
  protected readonly blocker = computed<string | null>(() => {
    if (this.busy()) return null;
    if (this.engine.unreachable()) return 'The engine is not reachable — start it to run.';
    if (this.nodes().length === 0) return 'The canvas is empty — drop a flow or node onto it.';
    if (this.needsPainting() && this.painting() === null)
      return 'The Painting box has no painting — pick one from the catalogue or open a file.';
    const missing = this.unjoined();
    if (missing.length)
      return `${missing.join('; ')}. A port outlined in red has nothing joined to it — the painting usually feeds more than one box.`;
    const big = this.enlargeTooBig();
    if (big)
      return `Enlarge would make a ${big}px picture; ${MAX_ENLARGE}px is the most that can be saved. Lower "Bigger by", or start from a smaller one.`;
    return null;
  });

  /** Which layer is on its way to the bucket, by filename. */
  protected readonly keeping = signal<string | null>(null);
  /** What has been kept out of this run, so the button can say so. */
  protected readonly alreadyKept = signal<Set<string>>(new Set());

  /** The two lines to paste when the engine has to be started by hand. */
  protected readonly startByHand = START_BY_HAND;

  /** True while the card is being handed back, so the button can say so. */
  protected readonly evicting = signal(false);

  /**
   * The kept pieces ticked for a bulk action, by id.
   *
   * A set across the whole shelf, not a painting at a time: the shelf is one
   * flat list, so a selection is just which ids are in it. The sticky bar shows
   * and acts on exactly these.
   */
  protected readonly selected = signal<Set<string>>(new Set());

  /** Progress through a bulk Enlarge — "2 of 5" — or null when none is running. */
  protected readonly enlarging = signal<string | null>(null);

  /** Progress through a bulk Film — "2 of 5" — or null when none is running. */
  protected readonly filming = signal<string | null>(null);

  constructor() {
    void this.wake();
    this.recall();
    void this.kept.refresh();

    // Arrow keys step through the shelf while a piece is shown full size. On
    // the document because the fullscreen element is the picture itself, which
    // is not ours to put a listener on.
    document.addEventListener('keydown', this.onFullscreenKey);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);

    const from = this.route.snapshot.queryParamMap.get('from');
    if (from) void this.continueFrom(from);
  }

  /**
   * Picks up the piece named in the address, as if it had been taken off the
   * shelf by hand.
   *
   * So the Assets page can hand a cut layer straight to the workshop. The
   * shelf here is what this session made; the library of everything the
   * nights cut is a page of its own, and walking back to find a layer on a
   * list of hundreds is not a thing anybody would do twice.
   */
  private async continueFrom(id: string): Promise<void> {
    await this.kept.ensure();
    const piece = this.kept.pieces().find((one) => one.id === id);
    if (!piece) {
      this.failure.set('that piece is not on the shelf any more');
      return;
    }
    // The bytes, which `workFrom` reads back from the url the shelf fetched —
    // and nothing has been scrolled to here, so nothing has fetched them.
    await this.kept.show(id);
    await this.workFrom(piece);
  }

  /**
   * The sentence the loaded graph is painting with, if any.
   *
   * So a saved result carries the prompt that made it, to be reused as the
   * motion when the shelf films it later. The first non-empty `prompt` across
   * the graph's boxes — the graphs here have one that matters (a generate, a
   * repaint, a film), and a cut or a compose has none.
   */
  private promptInPlay(): string | undefined {
    for (const node of this.nodes()) {
      const prompt = node.params['prompt'];
      if (typeof prompt === 'string' && prompt.trim()) return prompt.trim();
    }
    return undefined;
  }

  /**
   * Sends one layer to the bucket.
   *
   * The engine's folder is scratch — it is cleared whenever he likes and lives
   * on one machine. This is the only route by which anything the atelier makes
   * leaves that machine. A run keeps its own results as they land (see
   * `keepResult`); the on-disk recovery list is still saved by hand, one press
   * at a time. `as` names the kind, for a generate that would otherwise be
   * filed under its long recipe of a name.
   */
  protected async save(file: string, as?: string): Promise<void> {
    if (this.keeping()) return;
    this.keeping.set(file);
    this.failure.set(null);
    try {
      // Through the engine service, which annotates every request to
      // 127.0.0.1 with `targetAddressSpace: 'loopback'`. This was the one
      // engine request in the page that did not: Chrome has gated a public
      // page reaching loopback since 142, and from 156 the gate cannot be
      // turned off, so an unannotated request is refused before it is sent.
      const got = await this.engine.layerBytes(file);

      // A clip cannot be measured with an `Image`, and asking costs a decode
      // of the whole file. The engine named it, so the node that made it is
      // what says how big it is.
      const film = this.filmed().find((made) => made.file === file);
      const clip = film !== undefined || got.type === 'video/mp4';
      // The box that filmed it, where there still is one. A clip recovered
      // from the engine's folder has no box behind it any more — its run is
      // over — so it is measured by loading it, which for a video means
      // reading the header and not decoding a frame.
      const size = film ?? (clip ? await clipSize(got) : await this.sizeOf(got));

      const kept = await this.kept.keep(got, {
        name: this.called() ?? this.chosen() ?? file,
        kind: as ?? (clip ? 'clip' : kindOf(file)),
        media: clip ? 'video/mp4' : 'image/png',
        tokenId: this.tokenId().trim() || undefined,
        width: size.width,
        height: size.height,
        // The sentence that made it, so it can be filmed later with the prompt
        // that painted it rather than a generic one.
        prompt: this.promptInPlay(),
      });
      // The shelf fetches a piece's bytes only when its tile is scrolled to, and
      // the one just saved sits below the fold — so fetch it now, or it reads
      // "Fetching…" with no picture until the shelf happens to be scrolled past.
      void this.kept.show(kept.id);
      this.alreadyKept.update((all) => new Set(all).add(file));
    } catch (error) {
      // The real one to the console as well as a sentence on screen. A
      // minified message — "f is not iterable" — is the whole of what a
      // failure here used to leave behind, and it named neither the stage nor
      // the value.
      console.error('keeping a layer failed', error);
      // And where the piece still is, which is the part worth knowing. The
      // engine wrote it to its own folder when the run finished and it is
      // still there: a failed save loses the press, not the picture. Say so,
      // because the instinct on seeing an error after half an hour of
      // rendering is to reload, and reloading is the only thing that would
      // actually lose it.
      const why = error instanceof Error ? error.message : 'it could not be kept';
      this.failure.set(
        `${why} — it is still on the engine, so press Save again rather than reloading`
      );
    } finally {
      this.keeping.set(null);
    }
  }

  /**
   * Saves everything a single run produced, as it finishes.
   *
   * The pictures and the clips, not the sketch piece — a piece is code and is
   * kept by hand, because keeping one is not the same as publishing it (that is
   * still a line in `sketches/registry.ts`). Sequential: each save is a fetch
   * off the engine and an upload, and the card is busy. A failed save stops the
   * rest — `save` leaves the picture on the engine and says what went wrong, so
   * the recovery list below is the way back to the ones it did not reach.
   */
  private async keepResult(): Promise<void> {
    const run = this.result();
    if (!run) return;
    for (const file of run.saved) {
      if (this.alreadyKept().has(file)) continue;
      await this.save(file);
      if (this.failure()) return;
    }
    for (const clip of this.filmed()) {
      if (this.alreadyKept().has(clip.file)) continue;
      await this.save(clip.file);
      if (this.failure()) return;
    }
  }

  /**
   * Writes one result to this computer, without sending it to the bucket.
   *
   * The other half of what the Keep node's removal left: Save sends a result to
   * the bucket, this downloads it. Through the engine service, which annotates
   * the request to 127.0.0.1 as loopback — a bare `<a download>` on the layer
   * url would be refused by Chrome's local-network gate before it fetched.
   */
  protected async download(file: string): Promise<void> {
    this.failure.set(null);
    try {
      const bytes = await this.engine.layerBytes(file);
      const url = URL.createObjectURL(bytes);
      const link = document.createElement('a');
      link.href = url;
      link.download = file;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      this.failure.set(error instanceof Error ? error.message : 'it could not be downloaded');
    }
  }

  /** The size of a picture, so the shelf can say how big each one is. */
  private sizeOf(picture: Blob): Promise<{ width: number; height: number }> {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(picture);
      const image = new Image();
      const done = (size: { width: number; height: number }) => {
        URL.revokeObjectURL(url);
        resolve(size);
      };
      // Bounded, like everywhere else here: an image that neither loads nor
      // fails would otherwise hold the save open for ever.
      const timer = setTimeout(() => done({ width: 0, height: 0 }), 5000);
      image.onload = () => {
        clearTimeout(timer);
        done({ width: image.naturalWidth, height: image.naturalHeight });
      };
      image.onerror = () => {
        clearTimeout(timer);
        done({ width: 0, height: 0 });
      };
      image.src = url;
    });
  }

  private async wake(): Promise<void> {
    await this.engine.check();
    if (this.engine.unreachable()) return;

    // A run started before this page was loaded — or before it was reloaded —
    // is still going on this machine, and the engine knows its name. Picking
    // it up again beats showing an idle page beside a card that is busy.
    const already = this.engine.health()?.job;
    if (already) {
      this.busy.set(true);
      void this.watch(already).finally(() => {
        this.busy.set(false);
        void this.engine.check();
      });
    }

    try {
      this.catalogue.set(await this.engine.catalogue());
    } catch {
      // Not fatal: the status strip already says the engine is unwell, and an
      // empty palette says the same thing in the place you would look for it.
      this.catalogue.set([]);
    }

    // The graph came back from storage before the catalogue did, so anything
    // it was missing could not be filled in then. Now it can.
    this.nodes.update((nodes) =>
      nodes.map((node) => ({ ...node, params: this.filled(node.type, node.params) }))
    );

    // Already quiet on failure, because an engine too old to have flows is an
    // engine with no buttons rather than a broken page.
    this.flows.set(await this.engine.flows());
  }

  /**
   * Drops a ready-made graph on the canvas, in place of whatever was there.
   *
   * **It replaces rather than adds.** Merging two graphs leaves boxes on top
   * of each other and wires going nowhere, and the one thing a flow is for is
   * arriving correct.
   */
  protected start(flow: FlowDef): void {
    // The ids in a flow are readable — `painting`, `grow`, `keep` — and are
    // made unique here, because two flows in a row would otherwise collide
    // with each other in localStorage.
    const run = Math.random().toString(36).slice(2, 7);
    const named = (at: string) => `${at}-${run}`;

    this.redraw({
      nodes: flow.nodes.map((node) => ({
        id: named(node.at),
        type: node.type,
        // The engine says what follows what; this page decides how wide a box
        // is, so it is this page that turns a column into a position.
        x: 30 + node.column * (NODE_WIDTH + 70),
        y: 30 + node.row * 190,
        params: this.filled(node.type, node.params),
      })),
      edges: flow.edges.map(([source, from, target, to]) => ({
        from: [named(source), from] as [string, string],
        to: [named(target), to] as [string, string],
      })),
    });

    // Look at the whole of it: the widest flow is six boxes across, which is
    // wider than the canvas on any screen.
    this.fitting.update((times) => times + 1);
    this.result.set(null);
    this.failure.set(null);
  }

  /**
   * Every setting a node takes, with what the engine says each one should be
   * where the graph itself does not say.
   *
   * A flow sets the two or three settings it is about and leaves the rest, and
   * a graph brought back from before a setting existed has never heard of it.
   * Both ran correctly — the engine fills a missing setting with its default —
   * and both drew an empty box on screen, so the number that was going to be
   * used was the one thing not written anywhere he could see it.
   *
   * A node the catalogue has never heard of keeps exactly what it arrived
   * with: a saved graph can outlive the engine that could run it, and
   * inventing settings for it would be inventing them from nothing.
   */
  private filled(
    type: string,
    params: Record<string, unknown> = {}
  ): Record<string, string | number | boolean> {
    const known = this.catalogue().find((entry) => entry.key === type);
    const filled: Record<string, string | number | boolean> = {};
    for (const param of known?.params ?? []) filled[param.name] = param.default;

    return { ...filled, ...(params as Record<string, string | number | boolean>) };
  }

  /**
   * A graph survives a reload, because drawing one is work.
   *
   * In the browser only. The engine keeps nothing, which is the same promise
   * the rest of this page makes.
   */
  private recall(): void {
    try {
      const kept = localStorage.getItem(SAVED);
      if (!kept) return;
      const drawn = JSON.parse(kept) as Drawn;
      this.nodes.set(
        (drawn.nodes ?? []).map((node) => ({
          ...node,
          params: this.filled(node.type, node.params),
        }))
      );
      this.edges.set(drawn.edges ?? []);
    } catch {
      // A private window, blocked storage, or something written by an older
      // version of this page. An empty canvas is a fine thing to fall back to.
    }
  }

  protected redraw(drawn: Drawn): void {
    this.nodes.set(drawn.nodes);
    this.edges.set(drawn.edges);
    try {
      localStorage.setItem(SAVED, JSON.stringify(drawn));
    } catch {
      // Not worth telling anyone about: the graph is on screen either way.
    }
  }

  protected clear(): void {
    this.redraw({ nodes: [], edges: [] });
    this.result.set(null);
    this.failure.set(null);
  }

  protected chose(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.take(file, file ? file.name : null);
    // His own file is whatever he gave it. There is no bigger copy of it to
    // fetch, so Run does not offer one.
    this.fromCatalogue.set(null);
    this.at.set(null);
  }

  /** The pending fetch, if typing has not settled yet. */
  private settling: ReturnType<typeof setTimeout> | null = null;

  /**
   * Typing an id fetches it, once the typing stops.
   *
   * There was a Fetch button beside the field, which is a second thing to aim
   * at for an action the field has already described. What it protected
   * against was fetching painting 1 and then 19 on the way to 195, and a
   * wait does that without asking for a click.
   */
  protected tokenTyped(value: string): void {
    this.tokenId.set(value);
    this.whenSettled();
  }

  /** Enter does not wait, because pressing it is the decision itself. */
  protected tokenEntered(): void {
    this.stopSettling();
    void this.byId();
  }

  private whenSettled(): void {
    this.stopSettling();
    this.settling = setTimeout(() => {
      this.settling = null;
      const token = this.tokenId().trim();
      // Nothing typed is nothing to fetch, and the one already loaded is
      // already loaded. A failed one is not remembered, so retyping it tries
      // again, which is the only way back from a typo.
      if (!token || token === this.fromCatalogue()) return;
      void this.byId();
    }, SETTLES);
  }

  private stopSettling(): void {
    if (this.settling !== null) clearTimeout(this.settling);
    this.settling = null;
  }

  /**
   * Set when the page goes, so a run being followed stops being asked about.
   *
   * `watch` polls once a second and ends only when the engine says the run has
   * ended. Leaving the atelier mid-run left that loop going for the life of the
   * tab: a request a second, for ever, about a job nobody was looking at.
   */
  private gone = false;

  ngOnDestroy(): void {
    this.stopSettling();
    this.gone = true;
    document.removeEventListener('keydown', this.onFullscreenKey);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
  }

  /**
   * The same painting, by its token id instead of by finding the file.
   *
   * Takes the best copy the catalogue has rather than the one a tile would
   * use: cutting a layer from a 95 KB thumbnail gives a 95 KB layer.
   */
  protected async byId(wanted: Wanted = 'web'): Promise<void> {
    const token = this.tokenId().trim();
    if (!token || this.fetching()) return;

    this.fetching.set(true);
    this.failure.set(null);
    try {
      const got = await this.catalogueImages.byId(token, wanted);
      const size = got.width ? ` · ${got.width}×${got.height}` : '';
      const note = got.reduced ? ' · reduced to the medium size' : '';
      this.take(
        got.blob,
        `${got.name}${size}${note}`,
        got.name,
        got.width ? { width: got.width, height: got.height } : null
      );
      // Remembered so the Run button can offer to go and get the big copy,
      // and so that a file chosen by hand does not pretend it can.
      this.fromCatalogue.set(token);
      this.at.set(wanted);
    } catch (error) {
      this.failure.set(error instanceof Error ? error.message : 'that id could not be read');
    } finally {
      this.fetching.set(false);
    }
  }

  /**
   * Makes a kept piece the painting everything else works from.
   *
   * The bytes are already here, as the object url the thumbnail is drawn
   * from, so this costs nothing but reading them back. What it does cost is
   * the catalogue link: a piece off the shelf has no token, so Run must stop
   * offering to go and fetch a bigger copy of a painting this no longer is.
   *
   * **A clip comes back as its last frame, not as itself.** The engine takes
   * a picture and a sentence and has never taken a video: this button sent it
   * the mp4 and was answered *that file is not an image*, with the whole file
   * uploaded first. The final frame is what a continuation has to start from
   * anyway — it is exactly what `scenes` hands to the scene after it inside
   * one run — so picking up a clip hours later is the same operation on a file
   * off the shelf.
   */
  protected async workFrom(piece: KeptPiece): Promise<void> {
    const url = this.kept.urls()[piece.id];
    if (!url) return;
    try {
      const bytes = this.kept.isClip(piece)
        ? await this.kept.lastFrame(piece)
        : await fetch(url).then((answer) => answer.blob());
      // Said in the name, because the preview is then a still and there is
      // otherwise nothing to show which of the two it is.
      const called = piece.name || piece.kind || piece.id;
      this.take(
        bytes,
        this.kept.isClip(piece) ? `${called} — last frame` : called,
        null,
        this.kept.isClip(piece) ? null : { width: piece.width, height: piece.height }
      );
      this.fromCatalogue.set(null);
    } catch (error) {
      // The reader's own words where it has any: "does not say how long it is"
      // names the file, and "could not be read back" named nothing.
      this.failure.set(
        error instanceof Error && error.message
          ? error.message
          : 'that piece could not be read back'
      );
    }
  }

  /**
   * The piece's address, on the clipboard.
   *
   * Absolute, because the point of it is to be pasted somewhere that is not
   * this page — into a message, into a note, into a conversation about which
   * of four tries was the good one. It is the route the thumbnail is fetched
   * from and it is behind the admin guard, so it is an address rather than a
   * way in: anybody who follows it without his sign-in is refused.
   */
  protected async copyLink(piece: KeptPiece): Promise<void> {
    const where = this.kept.imageUrl(piece.id);
    const address = where.startsWith('http') ? where : new URL(where, location.origin).toString();
    try {
      await navigator.clipboard.writeText(address);
      this.copied.set(piece.id);
      setTimeout(() => {
        if (this.copied() === piece.id) this.copied.set(null);
      }, 2000);
    } catch {
      // A clipboard can be refused — a page without focus, a browser without
      // permission — and a tick that is a lie is worse than no tick.
      this.failure.set('the clipboard would not take it');
    }
  }

  /** Which piece's address was just copied, for the tick on the button. */
  protected readonly copied = signal<string | null>(null);

  /**
   * What the engine still has in its run folder.
   *
   * **The way back to a finished run.** A clip that took four and a half hours
   * was written, reported, and never shown, because the page looked for boxes
   * of one type and the box that filmed was the other. The file was on the
   * disk the whole time and there was no route to it from the page that had
   * asked for it — and there is none either for a run whose page was reloaded,
   * which is the same loss with a more ordinary cause.
   *
   * `out/` is scratch and is never swept, so everything is still there. Asked
   * for rather than fetched on load: the engine is usually not running, and a
   * page that reaches for it on every visit is a page that fails on every
   * visit.
   */
  protected readonly onDisk = signal<StillHere[]>([]);
  protected readonly looking = signal(false);
  protected readonly looked = signal(false);

  protected async lookOnDisk(): Promise<void> {
    this.looking.set(true);
    this.failure.set(null);
    try {
      this.onDisk.set(await this.engine.stillHere());
      this.looked.set(true);
    } catch (error) {
      this.failure.set(
        error instanceof Error && error.message
          ? error.message
          : 'the engine would not say what it has'
      );
    } finally {
      this.looking.set(false);
    }
  }

  /** When one was written, as a clock rather than a count of seconds. */
  protected whenOf(when: number): string {
    return new Date(when * 1000).toLocaleString();
  }

  /** How big one is, in the unit a person would use. */
  protected sizeIn(bytes: number): string {
    return bytes >= 1024 * 1024
      ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
      : `${Math.round(bytes / 1024)} KB`;
  }

  /**
   * Which clips are picked for joining, in the order they were picked.
   *
   * An ordered list of ids rather than a set, because the order *is* the film.
   * Two clips joined the other way round are a different clip, and a Set
   * would hand them over in whatever order the shelf happens to be in.
   */
  protected readonly picked = signal<string[]>([]);

  protected isPicked(piece: KeptPiece): boolean {
    return this.picked().includes(piece.id);
  }

  /** Where in the join this one sits, for the number on its tile. */
  protected pickedAt(piece: KeptPiece): number {
    return this.picked().indexOf(piece.id) + 1;
  }

  protected pick(piece: KeptPiece): void {
    this.picked.update((all) =>
      all.includes(piece.id) ? all.filter((id) => id !== piece.id) : [...all, piece.id]
    );
  }

  /** The picked clips, as the shelf knows them, in picked order. */
  private readonly picking = computed(() => {
    const shelf = this.kept.pieces();
    return this.picked()
      .map((id) => shelf.find((piece) => piece.id === id))
      .filter((piece): piece is KeptPiece => piece !== undefined);
  });

  protected readonly canJoin = computed(
    () => this.picking().length >= 2 && !this.joining() && !this.engine.unreachable()
  );

  protected readonly joining = signal(false);

  /**
   * The picked clips as one longer clip, kept.
   *
   * **This is the other half of continuing one.** `workFrom` hands a clip's
   * last frame back as the painting, so the next run carries on from where it
   * stopped — but that leaves two files, and the film is the two of them in
   * order. The model cannot make a long clip in one go: it holds every frame
   * in memory at once, so twelve seconds is four times the card three seconds
   * needs. Long clips are made in pieces and put together, which is what
   * `scenes` does inside one run and what this does to runs hours apart.
   *
   * Joined on the engine, where ffmpeg already is. Kept through the same
   * button everything else is kept through, so the result is a piece like any
   * other — pickable again, so a long film is built in several joins.
   */
  protected async joinPicked(): Promise<void> {
    const clips = this.picking();
    if (clips.length < 2) return;

    this.joining.set(true);
    this.failure.set(null);
    try {
      // From the shelf's own object urls, which are already fetched: these
      // are the bytes the thumbnails are drawn from.
      const bytes = await Promise.all(
        clips.map(async (piece) => {
          await this.kept.show(piece.id);
          const url = this.kept.urls()[piece.id];
          if (!url) throw new Error(`${piece.name || piece.kind} could not be read back`);
          return fetch(url).then((answer) => answer.blob());
        })
      );

      const first = clips[0];
      const made = await this.engine.join(bytes, { width: first.width, height: first.height });
      await this.kept.keep(made, {
        name: first.name || first.kind || 'joined',
        kind: 'joined',
        media: 'video/mp4',
        width: first.width,
        height: first.height,
      });
      this.picked.set([]);
    } catch (error) {
      this.failure.set(
        error instanceof Error && error.message ? error.message : 'those clips would not join'
      );
    } finally {
      this.joining.set(false);
    }
  }

  /**
   * The piece, as big as the screen will make it.
   *
   * The browser's own fullscreen rather than an overlay of our own: it is one
   * call, Escape leaves it, and a clip keeps its controls. Found in the
   * document by the handle on its wrapper, because the button is below the
   * details and a template reference inside a branch does not reach out of
   * it.
   */
  protected fullSize(piece: KeptPiece): void {
    this.fullscreenAt = this.kept.pieces().findIndex((one) => one.id === piece.id);
    const media = this.mediaElement(piece.id);
    void media?.requestFullscreen?.().catch(() => undefined);
  }

  /**
   * Which kept piece is shown full size, so the arrows know where they are.
   * −1 when nothing is, which is how the key handler stays quiet otherwise.
   */
  private fullscreenAt = -1;

  private readonly onFullscreenChange = (): void => {
    if (!document.fullscreenElement) this.fullscreenAt = -1;
  };

  private readonly onFullscreenKey = (event: KeyboardEvent): void => {
    if (this.fullscreenAt < 0) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      void this.stepFullSize(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      void this.stepFullSize(-1);
    }
  };

  /**
   * The next or previous kept piece, full size.
   *
   * Switching the fullscreen element while already fullscreen is allowed and
   * needs no fresh gesture — the arrow press is one anyway. The one catch is
   * the shelf's lazy loading: a tile that has never been scrolled to has no
   * picture in the DOM yet, so the piece is fetched and then waited for before
   * it can be shown.
   */
  private async stepFullSize(by: number): Promise<void> {
    const pieces = this.kept.pieces();
    const next = this.fullscreenAt + by;
    if (next < 0 || next >= pieces.length) return;

    const piece = pieces[next];
    await this.kept.show(piece.id);
    const media = await this.mediaOnceDrawn(piece.id);
    if (!media) return;
    this.fullscreenAt = next;
    void media.requestFullscreen?.().catch(() => undefined);
  }

  private mediaElement(id: string): HTMLElement | null {
    return document.querySelector<HTMLElement>(
      `[data-media="${id}"] img, [data-media="${id}"] video`
    );
  }

  /** The piece's media once the shelf has drawn it — it appears only after its
   *  url arrives, so a just-fetched one needs a moment. Bounded, like the rest. */
  private mediaOnceDrawn(id: string): Promise<HTMLElement | null> {
    return new Promise((resolve) => {
      let tries = 0;
      const look = (): void => {
        const found = this.mediaElement(id);
        if (found || tries++ > 30) resolve(found);
        else setTimeout(look, 16);
      };
      look();
    });
  }

  private take(
    painting: Blob | null,
    called: string | null,
    named: string | null = null,
    size: { width: number; height: number } | null = null
  ): void {
    const old = this.preview();
    if (old) URL.revokeObjectURL(old);

    this.painting.set(painting);
    this.chosen.set(called);
    // Only a painting fetched from the catalogue has a name of its own; a file
    // chosen by hand is named by its line, which is its file name.
    this.called.set(named);
    this.preview.set(painting ? URL.createObjectURL(painting) : null);
    this.result.set(null);
    this.failure.set(null);
    // The size, for the Enlarge cap: taken from the caller when it knows it (a
    // catalogue or shelf piece carries its own), else read off the bytes. A clip
    // has no still size to read, so it stays null and the cap simply does not
    // fire on one.
    this.paintingSize.set(size);
    if (painting && !size) {
      void this.sizeOf(painting).then(
        (got) => this.paintingSize.set(got),
        () => this.paintingSize.set(null)
      );
    }
  }

  /**
   * The switch beside the status.
   *
   * Stopping is a request to the engine. Starting is not — a page cannot
   * launch a program, so it asks Windows through the `atelier://` handler and
   * then waits to see whether anything answers.
   */
  protected async toggleEngine(): Promise<void> {
    this.failure.set(null);
    try {
      if (this.engine.unreachable()) {
        await this.engine.start();
        // The palette comes from the engine, so it arrives with the engine —
        // and so do the ready-made flows, which did not. The box that offers
        // them went on showing the line for starting the engine by hand, to
        // an engine that had just been started, until the page was reloaded.
        this.catalogue.set(await this.engine.catalogue());
        this.flows.set(await this.engine.flows());
      } else {
        await this.engine.stop();
        this.catalogue.set([]);
        this.flows.set([]);
      }
    } catch (error) {
      this.failure.set(error instanceof Error ? error.message : 'the switch did not work');
    }
  }

  /**
   * Hands the card back, saying so while it happens.
   *
   * Dropping a model is not instant — Edit's weights are gigabytes — and the
   * button looked dead until it finished. So it reads "Handing it back…" and
   * refuses a second press.
   */
  protected async handBack(): Promise<void> {
    if (this.evicting()) return;
    this.evicting.set(true);
    try {
      await this.engine.evict();
    } finally {
      this.evicting.set(false);
    }
  }

  /**
   * Opens the shelf for arranging. Needs no painting: this box stands on the
   * cut pieces, which is why it is the one box in the catalogue with nothing
   * joined to its left.
   */
  protected arrange(node: GraphNode): void {
    this.failure.set(null);
    this.arranging.set(node);
  }

  protected arrangementOf(node: GraphNode): string {
    const held = node.params['arrangement'];
    return typeof held === 'string' ? held : '';
  }

  /**
   * The arrangement goes on the node; the picture is held for the next Run.
   *
   * Both halves matter. The json is what survives a reload, and the png is
   * what the engine is actually given — it cannot see the shelf, so the page
   * sends the picture the way it sends the painting.
   */
  protected arranged(made: { arrangement: string; picture: Blob }): void {
    const node = this.arranging();
    this.arranging.set(null);
    if (!node) return;

    this.composition.set(made.picture);
    this.redraw({
      nodes: this.nodes().map((n) =>
        n.id === node.id ? { ...n, params: { ...n.params, arrangement: made.arrangement } } : n
      ),
      edges: this.edges(),
    });
  }

  /** Opens the painting for marking. Needs a painting, which is the catch. */
  protected draw(node: GraphNode): void {
    if (!this.preview()) {
      this.failure.set('Choose a painting first — there is nothing to mark.');
      return;
    }
    this.failure.set(null);
    this.marking.set(node);
  }

  protected marksOf(node: GraphNode): Marks {
    return readMarks(node.params['points']);
  }

  /** Marks come back as json on the node, so a graph stays one saveable thing. */
  protected marked(marks: Marks): void {
    const node = this.marking();
    this.marking.set(null);
    if (!node) return;

    this.redraw({
      nodes: this.nodes().map((n) =>
        n.id === node.id ? { ...n, params: { ...n.params, points: JSON.stringify(marks) } } : n
      ),
      edges: this.edges(),
    });
  }

  /**
   * Run, or first ask which copy of the painting to run on.
   *
   * A graph takes minutes and what goes in decides what comes out, at the same
   * size — so the small copy answers "is this the right instruction" in a
   * fraction of the time, and the big one is for the run he means to keep.
   * Asked rather than remembered, because the answer is different for the
   * fourth attempt and the fifth.
   *
   * Only where there is a bigger copy to fetch. A file he chose himself runs
   * as it is.
   */
  protected asked(): void {
    // Only worth asking when the graph actually uses the painting: a Generate
    // makes a picture from nothing, so which copy of the last-loaded painting
    // to fetch is a question about a box that is not on the canvas.
    if (this.fromCatalogue() && this.needsPainting() && !this.busy()) {
      this.choosing.set(true);
      return;
    }
    void this.run();
  }

  /**
   * Runs the graph, fetching the big copy first when that is what was chosen.
   *
   * The fetch is part of the run rather than something to do beforehand: it is
   * five megabytes over a slow host, and nobody wants it until the moment they
   * have decided to wait for the run itself.
   */
  protected async run(wanted?: Wanted): Promise<void> {
    this.choosing.set(false);

    const token = this.fromCatalogue();
    if (wanted && token && wanted !== this.at()) {
      await this.byId(wanted);
      if (this.failure()) return;
    }

    const loaded = this.painting();
    if (this.needsPainting() && !loaded) return;
    // A graph with no Painting box uses no painting, but the engine's field is
    // still required; a 1×1 stands in (see blankPainting).
    const painting = loaded ?? blankPainting();

    this.busy.set(true);
    this.failure.set(null);
    this.result.set(null);
    this.job.set(null);
    this.stopping.set(false);
    try {
      // The engine wants nodes keyed by id and edges as flat quadruples.
      const nodes: Record<string, { type: string; params: Record<string, unknown> }> = {};
      for (const node of this.nodes()) nodes[node.id] = { type: node.type, params: node.params };
      const edges = this.edges().map((e) => [e.from[0], e.from[1], e.to[0], e.to[1]]);

      // The arranged picture goes up beside the painting, because the engine
      // cannot see the shelf the pieces came off.
      const started = await this.engine.startGraph(painting, { nodes, edges }, this.composition());
      this.job.set(started);
      await this.watch(started.job);
      // Keep what it made, the moment it is made. Nothing the atelier produces
      // waits for a press any more.
      await this.keepResult();
    } catch (error) {
      // The engine's own words, which name the node at fault — the person
      // reading this is looking at a picture of boxes and needs to know which.
      this.failure.set(error instanceof Error ? error.message : 'the engine did not answer');
    } finally {
      this.busy.set(false);
      void this.engine.check();
    }
  }

  /** Ticks a shelf piece for a bulk action, or unticks it. */
  protected toggleSelected(id: string): void {
    this.selected.update((all) => {
      const next = new Set(all);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected clearSelection(): void {
    this.selected.set(new Set());
  }

  /** Stars every selected piece, or unstars them. The record only. */
  protected async favouriteSelected(favorite: boolean): Promise<void> {
    this.failure.set(null);
    try {
      await Promise.all([...this.selected()].map((id) => this.kept.setFavorite(id, favorite)));
    } catch {
      this.failure.set('some could not be changed; the sign-in may have lapsed');
    }
  }

  /** Forgets every selected piece, after one confirmation for the whole batch. */
  protected async deleteSelected(): Promise<void> {
    const ids = [...this.selected()];
    if (!ids.length) return;
    const go = await this.ask.confirm({
      title: `Forget ${ids.length} ${ids.length === 1 ? 'asset' : 'assets'}?`,
      body: ['They go from the bucket for good. Nothing here is undoable.'],
      yes: 'Yes, forget them',
      grave: true,
    });
    if (!go) return;
    this.failure.set(null);
    try {
      // One at a time, dropping each from the selection as it goes: a failure
      // then leaves the rest selected and stops where it is, rather than firing
      // every delete at once and losing track of which actually went.
      for (const id of ids) {
        await this.kept.forget(id);
        this.selected.update((all) => {
          const next = new Set(all);
          next.delete(id);
          return next;
        });
      }
    } catch {
      this.failure.set('some could not be forgotten; the sign-in may have lapsed');
    }
  }

  /**
   * Enlarges every selected picture, one after another, on the engine.
   *
   * Each piece goes through the same Enlarge (ESRGAN) graph the canvas offers —
   * the ready-made flow the engine declares — fed its own bytes as the painting,
   * and the result is kept straight away under that piece's name and painting.
   * Sequential, because the card runs one at a time; a stop or a failure ends
   * the batch, keeping whatever was enlarged before it. A piece whose result
   * would clear the save cap is left out: it could be made but not saved.
   */
  protected async enlargeSelected(): Promise<void> {
    if (this.busy()) return;

    const flow = this.flows().find((one) => one.key === 'enlarge');
    if (!flow) {
      this.failure.set('this engine has no Enlarge.');
      return;
    }

    // The flow as the engine wants a graph: nodes by id, edges as quadruples,
    // with the Enlarge node's scale fixed to the batch multiplier.
    const nodes: Record<string, { type: string; params: Record<string, unknown> }> = {};
    for (const node of flow.nodes) {
      const params =
        node.type === 'enlarge' ? { ...node.params, scale: BULK_ENLARGE_SCALE } : node.params;
      nodes[node.at] = { type: node.type, params: this.filled(node.type, params) };
    }
    const edges = flow.edges.map(([s, from, t, to]) => [s, from, t, to]);

    const ids = this.selected();
    const pieces = this.kept
      .pieces()
      .filter((piece) => ids.has(piece.id) && !this.kept.isClip(piece));
    // Left out rather than shrunk to fit: a result over the cap generates fine
    // but cannot be saved, so there is nothing to gain from running it.
    const doable = pieces.filter(
      (piece) => Math.round(Math.max(piece.width, piece.height) * BULK_ENLARGE_SCALE) <= MAX_ENLARGE
    );
    const skipped = pieces.length - doable.length;
    if (!doable.length) {
      this.failure.set(
        skipped
          ? `All ${skipped} are already at the ${MAX_ENLARGE}px limit — nothing to enlarge.`
          : 'Nothing to enlarge — pictures only, and none are selected.'
      );
      return;
    }

    this.busy.set(true);
    this.failure.set(null);
    this.result.set(null);
    this.stopping.set(false);
    let at = 0;
    try {
      for (const piece of doable) {
        if (this.gone) return;
        at += 1;
        this.enlarging.set(`${at} of ${doable.length}`);
        this.result.set(null);
        this.failure.set(null);
        this.job.set(null);

        await this.kept.show(piece.id);
        const url = this.kept.urls()[piece.id];
        if (!url) continue;
        const bytes = await fetch(url).then((answer) => answer.blob());

        const started = await this.engine.startGraph(bytes, { nodes, edges });
        this.job.set(started);
        await this.watch(started.job);
        if (this.stopping() || this.failure()) break;

        const done = this.result();
        if (!done) continue;
        for (const file of done.saved) {
          const got = await this.engine.layerBytes(file);
          const size = await this.sizeOf(got);
          const kept = await this.kept.keep(got, {
            name: piece.name || piece.kind || piece.id,
            kind: kindOf(file),
            media: 'image/png',
            tokenId: piece.tokenId ?? undefined,
            width: size.width,
            height: size.height,
          });
          void this.kept.show(kept.id);
        }
      }
      this.clearSelection();
      if (skipped && !this.failure())
        this.failure.set(`${skipped} already at the ${MAX_ENLARGE}px limit — those were skipped.`);
    } catch (error) {
      this.failure.set(error instanceof Error ? error.message : 'the engine did not answer');
    } finally {
      this.enlarging.set(null);
      this.busy.set(false);
      void this.engine.check();
    }
  }

  /**
   * Films every selected picture, one clip each.
   *
   * The same shape as {@link enlargeSelected}: the Film-it flow run once per
   * picture, sequential because the clip model fills the card on its own. Each
   * clip's motion is the prompt that painted the picture, when it carries one,
   * and {@link AMBIENT_MOTION} otherwise. The clip is read from the film box's
   * own output rather than from `saved` — a `.mp4` is not in that list, which is
   * pictures the page shows — and kept as a video.
   *
   * Minutes a clip, so a selection of several is a long unattended run; Stop
   * ends it between clips. No save cap like Enlarge: a few-second clip is small.
   */
  protected async filmSelected(): Promise<void> {
    if (this.busy()) return;

    const flow = this.flows().find((one) => one.key === 'film-it');
    if (!flow) {
      this.failure.set('this engine has no Film it.');
      return;
    }

    const ids = this.selected();
    const pieces = this.kept
      .pieces()
      .filter((piece) => ids.has(piece.id) && !this.kept.isClip(piece));
    if (!pieces.length) {
      this.failure.set('Nothing to film — pictures only, and none are selected.');
      return;
    }

    this.busy.set(true);
    this.failure.set(null);
    this.result.set(null);
    this.stopping.set(false);
    let at = 0;
    try {
      for (const piece of pieces) {
        if (this.gone) return;
        at += 1;
        this.filming.set(`${at} of ${pieces.length}`);
        this.result.set(null);
        this.failure.set(null);
        this.job.set(null);

        // The flow as a graph, with the film box's motion set to the prompt
        // that painted this picture, or an ambient default when it has none.
        const prompt = piece.prompt?.trim() || AMBIENT_MOTION;
        const nodes: Record<string, { type: string; params: Record<string, unknown> }> = {};
        for (const node of flow.nodes) {
          const params =
            node.type === 'video'
              ? { ...node.params, prompt, seconds: BULK_FILM_SECONDS }
              : node.params;
          nodes[node.at] = { type: node.type, params: this.filled(node.type, params) };
        }
        const edges = flow.edges.map(([s, from, t, to]) => [s, from, t, to]);

        await this.kept.show(piece.id);
        const url = this.kept.urls()[piece.id];
        if (!url) continue;
        const bytes = await fetch(url).then((answer) => answer.blob());

        const started = await this.engine.startGraph(bytes, { nodes, edges });
        this.job.set(started);
        await this.watch(started.job);
        if (this.stopping() || this.failure()) break;

        const file = this.result()?.produced['film']?.['file'];
        if (typeof file !== 'string') continue;
        const clip = await this.engine.layerBytes(file);
        const size = await clipSize(clip);
        const kept = await this.kept.keep(clip, {
          name: piece.name || piece.kind || piece.id,
          kind: 'clip',
          media: 'video/mp4',
          tokenId: piece.tokenId ?? undefined,
          width: size.width,
          height: size.height,
          // The same sentence it was filmed with, so a clip carries its motion.
          prompt,
        });
        void this.kept.show(kept.id);
      }
      this.clearSelection();
    } catch (error) {
      this.failure.set(error instanceof Error ? error.message : 'the engine did not answer');
    } finally {
      this.filming.set(null);
      this.busy.set(false);
      void this.engine.check();
    }
  }

  /**
   * Follows a run to its end, once a second.
   *
   * Nothing here times out. An edit is eighteen minutes and the first one of a
   * session spends four of those building its pipeline before the first step,
   * so any deadline worth having would be longer than anyone would wait for.
   * The run ends when the engine says it has.
   */
  private async watch(id: string): Promise<void> {
    let unanswered = 0;
    /** The first answer, which is where this page's own clock starts. */
    let first: { at: number; seconds: number } | null = null;

    for (;;) {
      await new Promise((again) => setTimeout(again, 1000));
      // The page has gone. The run carries on at the engine, which is where it
      // lives; nothing here needs to hear about it any more.
      if (this.gone) return;

      let state: JobState;
      try {
        state = await this.engine.job(id);
        unanswered = 0;
      } catch (error) {
        // One unanswered question is not a failed run. An edit is eighteen
        // minutes and the run is at the engine rather than in this page, so a
        // single dropped request used to end the watch and report "the engine
        // did not answer" over a run that was still going perfectly well.
        if (++unanswered >= UNANSWERED_BEFORE_GIVING_UP) throw error;
        continue;
      }

      first ??= { at: Date.now(), seconds: state.seconds };
      this.job.set({ ...state, seconds: ticking(state.seconds, first, Date.now()) });

      if (state.state === 'done') {
        // How long it took is the run's to know, not the graph's: the engine
        // answers the moment it starts and the clock belongs to the job.
        this.result.set(
          // The same file twice is two tiles with the same name and two Save
          // buttons: a flow can keep one output from two places.
          state.result
            ? { ...state.result, saved: [...new Set(state.result.saved)], seconds: state.seconds }
            : null
        );
        return;
      }
      if (state.state === 'failed') {
        this.failure.set(state.detail ?? 'the run failed');
        return;
      }
      if (state.state === 'cancelled') {
        this.failure.set('Stopped. Nothing was kept from this run.');
        return;
      }
    }
  }

  /**
   * Whether a stop has been asked for and not yet arrived.
   *
   * It looked broken, and it was not: a run stops between the denoising
   * steps, and one step of an edit is the best part of a minute. Pressing
   * Stop and watching nothing happen for fifty seconds is indistinguishable
   * from a button that does nothing, so the button says what it is waiting
   * for. A single forward pass of a twenty-billion-parameter model cannot be
   * interrupted; the alternative is killing the process and the model with
   * it.
   */
  protected readonly stopping = signal(false);

  protected async stopRun(): Promise<void> {
    const running = this.job();
    if (!running || this.stopping()) return;
    this.stopping.set(true);
    try {
      await this.engine.cancelJob(running.job);
    } catch (error) {
      this.stopping.set(false);
      this.failure.set(error instanceof Error ? error.message : 'it would not stop');
    }
  }

  /** What to show while it works: a count if there is one, else what it is doing. */
  protected readonly progress = computed(() => {
    const now = this.job();
    if (!now || now.state !== 'running') return null;
    const where = now.node ? `${now.node} · ${now.doneNodes + 1} of ${now.totalNodes}` : 'starting';
    const steps = now.steps ? ` · step ${now.step} of ${now.steps}` : '';
    return { where, steps, note: now.note, seconds: Math.round(now.seconds) };
  });

  /**
   * The depth map this run produced, if it made one.
   *
   * Found through the graph rather than by guessing at filenames: the page
   * knows which boxes are Depth boxes, and the run says what each box
   * produced.
   */
  protected readonly depthMap = computed(() => {
    const run = this.result();
    if (!run) return null;
    for (const node of this.nodes()) {
      if (node.type !== 'depth') continue;
      const made = run.produced?.[node.id]?.['file'];
      if (typeof made === 'string') return made;
    }
    return null;
  });

  /**
   * Whether anything in the run was asked for by name.
   *
   * The caveat under a result is about naming and scoring — a model that
   * answers with its best-shaped guess whether or not the thing is there,
   * which is **Find** and the boxes fed from it. A clip names nothing and
   * scores nothing, so under a film the warning was about something that had
   * not happened.
   */
  protected readonly named = computed(() => this.nodes().some((node) => node.type === 'find'));

  /**
   * The filled background this run made, if it made one.
   *
   * Found through the graph like the depth map: the page knows which boxes
   * are Fill boxes and the run says what each box produced. It is what the
   * parallax shows through the gap a shifted slice leaves, and a graph
   * without a Fill simply has none.
   */
  protected readonly behind = computed(() => {
    const run = this.result();
    if (!run) return null;
    for (const node of this.nodes()) {
      if (node.type !== 'fill') continue;
      const made = run.produced?.[node.id]?.['file'];
      if (typeof made === 'string' && made.length) return this.engine.layerUrl(made);
    }
    return null;
  });

  /**
   * The piece this run wrote, if it wrote one.
   *
   * The code itself, not a url. It never goes to a server — it came off this
   * machine's own engine and is handed straight to a frame with no network.
   */
  protected readonly written = computed(() => {
    const run = this.result();
    if (!run) return null;
    for (const node of this.nodes()) {
      if (node.type !== 'sketch') continue;
      const made = run.produced?.[node.id];
      const code = made?.['code'];
      if (typeof code === 'string' && code.length) {
        const file = made?.['file'];
        return { code, file: typeof file === 'string' ? file : null };
      }
    }
    return null;
  });

  /**
   * Every clip this run filmed.
   *
   * Clips are deliberately not in `run.saved`: that list is pictures, shown
   * in an `img` and offered to the bucket, and an mp4 in it rendered as a
   * broken image beside a Save that would not work. So they are found here.
   *
   * **Found by the file, not by the kind of box that made it.** This asked
   * for boxes of type `video` and there are two kinds that film — `Scenes`
   * is the other, and it is the one you reach for when you want length. A
   * four-and-a-half-hour Scenes run finished, wrote `28e867e2-scenes.mp4`,
   * reported success, and the page showed no player and no **Keep this
   * clip**: nothing was wrong except that nothing was looking for it. An
   * `.mp4` is a clip whatever drew it, which is a fact about the file rather
   * than a list of box names to keep in step with the engine.
   *
   * **A list, because a graph can film more than once.** It returned the
   * first and stopped, so a graph with a Video and a Scenes in it lost one of
   * them the same silent way.
   */
  protected readonly filmed = computed(() => {
    const run = this.result();
    if (!run) return [];

    const clips: { file: string; width: number; height: number }[] = [];
    for (const node of this.nodes()) {
      const made = run.produced?.[node.id];
      const file = made?.['file'];
      if (typeof file !== 'string' || !file.endsWith('.mp4')) continue;
      clips.push({
        file,
        // Reported by the box that made it. A video cannot be measured by
        // loading it into an `Image`, and decoding one to ask would cost
        // megabytes for two numbers.
        width: Number(made?.['width']) || 0,
        height: Number(made?.['height']) || 0,
      });
    }
    return clips;
  });

  /** A duration as a person says it: 47s, 20m 47s, 2h 04m. */
  protected readonly elapsed = elapsed;

  protected see(file: string): void {
    this.moving.set(this.engine.layerUrl(file));
  }

  /**
   * Keeps a written piece, so it can be looked at away from this machine.
   *
   * The code, not a picture. It goes to the same place a layer does and is
   * served back as text; nothing runs it but the sandboxed frame. A piece
   * kept here is not published — that is still a line added to
   * `sketches/registry.ts` by hand, deliberately.
   */
  protected async keepPiece(): Promise<void> {
    const piece = this.written();
    if (!piece || this.keeping()) return;

    const name = piece.file ?? 'piece';
    this.keeping.set(name);
    this.failure.set(null);
    try {
      await this.kept.keep(new Blob([piece.code], { type: 'text/javascript' }), {
        name: this.pieceName() || name,
        kind: 'piece',
        media: 'text/javascript',
        tokenId: this.tokenId().trim() || undefined,
        // A piece has no size: it is code, and the frame it runs in decides
        // how big it is drawn.
        width: 0,
        height: 0,
      });
      this.alreadyKept.update((all) => new Set(all).add(name));
    } catch (error) {
      this.failure.set(error instanceof Error ? error.message : 'it could not be kept');
    } finally {
      this.keeping.set(null);
    }
  }

  /** What the piece was asked for, which is the only name it has. */
  private pieceName(): string {
    const asking = this.nodes().find((node) => node.type === 'sketch')?.params?.['asking'];
    return typeof asking === 'string' ? asking.slice(0, 80) : '';
  }

  /** Whether the written piece is on screen, running. */
  protected readonly playing = signal(false);

  protected layerUrl(file: string): string {
    return this.engine.layerUrl(file);
  }
}
