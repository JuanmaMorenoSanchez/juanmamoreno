import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { atelierQuality } from '@domain/artwork/image-sizes';
import { environment } from '@environments/environment';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { inside } from '@shared/types/api-response.type';
import { lastFrame } from './last-frame';

/** The most useful sentence available about a failure. */
const said = (error: unknown): string => {
  const status = (error as { status?: number })?.status;
  if (status === 401 || status === 403) return 'the sign-in has lapsed; sign in again';
  if (status === 404) return 'it is no longer in the bucket';
  if (status) return `the backend answered ${status}`;
  return (error as { message?: string })?.message || 'it could not be fetched';
};

/** What arrived, in a few words, for when it was not what was wanted. */
const shapeOf = (answer: unknown): string => {
  if (answer === null || answer === undefined) return 'nothing';
  if (Array.isArray(answer)) return 'a list';
  if (typeof answer !== 'object') return `a ${typeof answer}`;
  const keys = Object.keys(answer);
  return keys.length ? `an object with ${keys.slice(0, 4).join(', ')}` : 'an empty object';
};

/** One thing he decided was worth keeping. */
export interface KeptPiece {
  id: string;
  name: string;
  tokenId: string | null;
  kind: string;
  /** `image/png` or `video/mp4`. Absent on anything kept before clips. */
  media?: string;
  width: number;
  height: number;
  bytes: number;
  created: string;
  /** Whether he starred it. Absent on a piece never starred. */
  favorite?: boolean;
  /**
   * The sentence that made it, when generated from one. Absent on a layer cut
   * from a real painting. Reused as the motion prompt when the shelf films it.
   */
  prompt?: string;
}

/**
 * The few things from the atelier that were kept.
 *
 * Everything the atelier makes lives on his own machine and is thrown away
 * when the engine stops. This is the other side of the save button: the only
 * route by which anything leaves that machine, and it is never taken without
 * being pressed.
 *
 * **The bytes come back through the backend, not from a url.** The service
 * stores no url for a piece, so there is none to hand out — which is the point:
 * a signed url is a credential with an expiry and a public one outlives any
 * decision to stop sharing it.
 */
@Injectable({ providedIn: 'root' })
export class KeptService {
  private readonly http = inject(HttpClient);
  private readonly admin = inject(AdminAuthService);

  private readonly held = signal<KeptPiece[]>([]);
  private readonly busy = signal(false);

  readonly pieces = this.held.asReadonly();
  readonly saving = this.busy.asReadonly();

  private get where(): string {
    return `${environment.backendUrl}atelier-pieces`;
  }

  /**
   * `bearerToken` rather than the raw one: it is null unless the token still
   * passes the checks here, so an expired credential is never sent anywhere.
   */
  private authorised() {
    return { headers: { Authorization: `Bearer ${this.admin.bearerToken() ?? ''}` } };
  }

  /** In flight or done, so several panels asking do not become several fetches. */
  private asked: Promise<void> | null = null;

  /**
   * Fetches the list once, however many times it is asked.
   *
   * The atelier refreshes on purpose, because it has just changed the list.
   * The catalogue only wants to read it, and a panel opening per painting
   * would otherwise be one request per row opened.
   */
  ensure(): Promise<void> {
    this.asked ??= this.refresh();
    return this.asked;
  }

  /**
   * Why the list could not be fetched, if it could not.
   *
   * Empty is a real answer — nothing has been kept for this painting — and a
   * refusal is not, and the two looked identical: a panel with no assets in
   * it. The usual cause is the page asking before the sign-in has been
   * restored, which answers 403 and used to be remembered as "there is
   * nothing".
   */
  private readonly listFailed = signal<string | null>(null);
  readonly listTrouble = this.listFailed.asReadonly();

  /**
   * Fetches the list, newest first, and holds it only if it is one.
   *
   * **Anything but a list used to be stored as the list.** An empty body, an
   * error page that answered 200, a shape changed at the other end: all of
   * them became the shelf, which then rendered nothing — silently, because
   * `.length` on an object is undefined and the template simply hid itself.
   * The next save spread that object and threw `f is not iterable` from a
   * minified bundle, with the bytes already in the bucket and nothing on
   * screen to say the piece had been kept.
   *
   * So the answer is checked, and a bad one leaves the shelf empty and says
   * what arrived in the console — an empty shelf is wrong in a way he can
   * see, and the next person debugging it gets the shape rather than a
   * TypeError three clicks later.
   */
  async refresh(): Promise<void> {
    this.asked = Promise.resolve();
    try {
      const answer = inside<KeptPiece[]>(
        await firstValueFrom(this.http.get<unknown>(this.where, this.authorised()))
      );
      if (!Array.isArray(answer)) {
        console.error('atelier-pieces answered something that is not a list:', answer);
        this.held.set([]);
        this.listFailed.set(`the backend answered ${shapeOf(answer)} rather than a list`);
        return;
      }
      this.held.set(answer);
      this.listFailed.set(null);
    } catch (error) {
      // **Not remembered as an answer.** `ensure` keeps the promise so that
      // ten panels opening are one request, and it kept a refusal just as
      // happily: the catalogue asked once, before the sign-in had been
      // restored, got a 403, and every painting on the page said it had no
      // assets for the rest of the visit.
      this.asked = null;
      this.held.set([]);
      this.listFailed.set(said(error));
    }
  }

  /** Keeps one. Throws, so the page can say why rather than going quiet. */
  async keep(
    piece: Blob,
    about: {
      name: string;
      kind: string;
      tokenId?: string;
      width: number;
      height: number;
      /** What it is. The backend checks this against its own allowlist. */
      media?: string;
      /** The sentence that made it, when generated from one. */
      prompt?: string;
    }
  ): Promise<KeptPiece> {
    this.busy.set(true);
    try {
      // The blob's own type when it has one, which it does when it came from
      // the engine over http. A clip sent as a png is written to the bucket as
      // a png and never plays.
      const media = about.media ?? (piece.type || 'image/png');

      const form = new FormData();
      form.append('piece', piece, `${about.kind}.${media === 'video/mp4' ? 'mp4' : 'png'}`);
      form.append('name', about.name);
      form.append('kind', about.kind);
      form.append('media', media);
      form.append('width', String(about.width));
      form.append('height', String(about.height));
      if (about.tokenId) form.append('tokenId', about.tokenId);
      if (about.prompt) form.append('prompt', about.prompt);

      // Refused once is not refused. A save is the end of a run that took
      // half an hour, and the usual reason for a 403 is an hour-old token
      // rather than anything about the piece — so the credential is renewed
      // and the same bytes are sent again. Renewal is silent when Google is
      // willing, which it is whenever he is still signed in there.
      const kept = inside<KeptPiece>(await this.sending(form));
      // Guarded here as well as where the list is fetched, because this is
      // the line that threw: a save that reached the bucket must not then
      // fail on the shelf it is being added to.
      this.held.update((all) => (Array.isArray(all) ? [kept, ...all] : [kept]));
      return kept;
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Posts the piece.
   *
   * It used to retry once with a fresh credential, which only ever meant
   * asking Google silently for another token. A wallet session cannot be
   * renewed without him, so there is nothing to come back with and nothing to
   * retry: a refusal is handled once, by the interceptor that drops the dead
   * session and shows him the door.
   */
  private sending(form: FormData): Promise<unknown> {
    return firstValueFrom(this.http.post<unknown>(this.where, form, this.authorised()));
  }

  async forget(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.where}/${id}`, this.authorised()));
    this.held.update((all) => all.filter((piece) => piece.id !== id));
    this.release(id);
  }

  /**
   * Corrects what a piece is a kind of.
   *
   * The only thing about a kept piece that can be changed, and it exists for
   * the nightly run: a layer is named after the subject the segmenter was
   * asked for, and when one mask answers three of them the name kept is
   * whichever came first — so a cut holding two figures arrives called "a
   * woman in green". The picture is right and the word is not.
   */
  async rename(id: string, kind: string): Promise<void> {
    const named = inside<KeptPiece>(
      await firstValueFrom(
        this.http.patch<unknown>(`${this.where}/${id}`, { kind }, this.authorised())
      )
    );
    this.held.update((all) =>
      all.map((piece) => (piece.id === id ? { ...piece, ...named } : piece))
    );
  }

  /**
   * Stars a piece, or unstars it.
   *
   * The same PATCH as `rename`, with the other field the backend allows. The
   * record only; the bytes are what was kept and never change.
   */
  async setFavorite(id: string, favorite: boolean): Promise<void> {
    const changed = inside<KeptPiece>(
      await firstValueFrom(
        this.http.patch<unknown>(`${this.where}/${id}`, { favorite }, this.authorised())
      )
    );
    this.held.update((all) =>
      all.map((piece) => (piece.id === id ? { ...piece, ...changed } : piece))
    );
  }

  /**
   * Object urls for pieces already fetched, by id.
   *
   * Because `imageUrl` cannot be put in an `img` or a `video`. The route is
   * behind the admin guard, the guard reads the `Authorization` header and
   * nothing else, and neither tag can send one — so the src was answered 403
   * and the shelf showed broken images from the day it was written. Nobody
   * noticed because nothing had been kept yet.
   *
   * The bytes are fetched with the credential and handed to the tag as a blob
   * instead. The alternative is a token in a url, which is a credential in
   * something that gets logged and shared.
   */
  private readonly shown = signal<Record<string, string>>({});
  readonly urls = this.shown.asReadonly();

  /**
   * Fetches one so it can be displayed. Safe to call again; it fetches once.
   */
  async show(id: string): Promise<void> {
    if (this.shown()[id] || this.asking.has(id)) return;
    this.asking.add(id);
    try {
      const bytes = await firstValueFrom(
        this.http.get(this.imageUrl(id), { ...this.authorised(), responseType: 'blob' })
      );
      this.shown.update((all) => ({ ...all, [id]: URL.createObjectURL(bytes) }));
      this.failed.update((all) => {
        const left = { ...all };
        delete left[id];
        return left;
      });
    } catch (error) {
      // Said out loud, where it used to be swallowed. A shelf of unlabelled
      // boxes with no pictures in them is indistinguishable from a shelf of
      // things that failed to save, and the usual cause is an hour-old
      // sign-in rather than anything about the piece.
      this.failed.update((all) => ({ ...all, [id]: said(error) }));
    } finally {
      this.asking.delete(id);
    }
  }

  /** Which pieces could not be fetched, and why. */
  private readonly failed = signal<Record<string, string>>({});
  readonly trouble = this.failed.asReadonly();

  /** In flight, so a shelf redrawing does not ask for the same bytes twice. */
  private readonly asking = new Set<string>();

  /**
   * Hands the file to the browser to save.
   *
   * The same bytes the thumbnail is made of, through the same credential: the
   * route is behind the guard, so a right-click on the picture saves a blob
   * url with no name and the wrong extension, and a plain link cannot send a
   * header at all.
   */
  async download(piece: KeptPiece): Promise<void> {
    await this.show(piece.id);
    const url = this.shown()[piece.id];
    if (!url) return;

    const link = document.createElement('a');
    link.href = url;
    // Named for the painting it came from, not the id it is filed under.
    const stem = `${piece.name || piece.kind || 'kept'}-${piece.kind}`.replace(/[^\w.-]+/g, '-');
    link.download = `${stem}.${this.isClip(piece) ? 'mp4' : 'png'}`;
    link.click();
  }

  /**
   * The last frame of a kept clip, as a picture.
   *
   * Here rather than in the page because the bytes are this service's: it
   * fetched them through the credential to draw the thumbnail, and the frame
   * is read off the same object url. The decoding itself is in `last-frame`,
   * which knows nothing about pieces and can be driven against a stand-in
   * video element.
   */
  async lastFrame(piece: KeptPiece): Promise<Blob> {
    await this.show(piece.id);
    const url = this.shown()[piece.id];
    if (!url) throw new Error(this.failed()[piece.id] ?? 'that clip could not be read back');
    return lastFrame(url);
  }

  /** Lets go of one object url. Called when a piece is forgotten. */
  private release(id: string): void {
    // Both copies. A forgotten piece leaves nothing behind to be shown, and a
    // blob url that outlives its piece is a handle on bytes nobody can reach.
    for (const held of [this.shown, this.smallShown]) {
      const url = held()[id];
      if (!url) continue;
      URL.revokeObjectURL(url);
      held.update((all) => {
        const left = { ...all };
        delete left[id];
        return left;
      });
    }
  }

  /**
   * Where to look at one. An address on the backend, not in a bucket.
   *
   * Still `/image` for a clip as well as a picture: that is the route's name
   * and what it serves is whatever the object says it is. The bucket is closed
   * to everyone but the backend, so this is the only address an asset has.
   */
  imageUrl(id: string): string {
    return `${this.where}/${id}/image`;
  }

  /** Where to look at a small copy of one. Pictures only; a clip has none. */
  thumbUrl(id: string): string {
    return `${this.where}/${id}/thumbnail`;
  }

  /**
   * Small copies, by id, for a page that shows many pieces at once.
   *
   * Kept apart from the full ones rather than replacing them. The atelier
   * works *from* a piece — it hands the bytes back to the engine as the next
   * thing's input — and working from a 480-pixel copy of a 2500-pixel layer
   * would quietly throw away everything the night spent the card on.
   */
  private readonly smallShown = signal<Record<string, string>>({});
  readonly smallUrls = this.smallShown.asReadonly();

  /** Fetches a small copy so it can be displayed. Safe to call again. */
  async showSmall(id: string): Promise<void> {
    if (this.smallShown()[id] || this.asking.has(`small:${id}`)) return;
    this.asking.add(`small:${id}`);
    try {
      const bytes = await firstValueFrom(
        this.http.get(this.thumbUrl(id), { ...this.authorised(), responseType: 'blob' })
      );
      this.smallShown.update((all) => ({ ...all, [id]: URL.createObjectURL(bytes) }));
      this.failed.update((all) => {
        const left = { ...all };
        delete left[id];
        return left;
      });
    } catch (error) {
      this.failed.update((all) => ({ ...all, [id]: said(error) }));
    } finally {
      this.asking.delete(`small:${id}`);
    }
  }

  /** Whether this one needs a player rather than an `img`. */
  isClip(piece: KeptPiece): boolean {
    return piece.media === 'video/mp4';
  }

  /**
   * Whether it was made from the big copy of the painting or the small one.
   *
   * Read off its own pixels. A model gives back the size it was given, so a
   * run on the web copy is a web-sized picture and a run on the medium
   * download is a big one — and in a thumbnail the two are indistinguishable,
   * which is the whole reason to say.
   */
  qualityOf(piece: KeptPiece): 'web' | 'high' {
    return atelierQuality(piece);
  }
}
