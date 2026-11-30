import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { PLATFORM_ID, TransferState, inject, makeStateKey } from '@angular/core';
import { Router } from '@angular/router';
import { Artwork } from '@domain/artwork/artwork';
import { Nft, NftThumbnail } from '@domain/artwork/artwork.entity';
import { ArtworkPort } from '@domain/artwork/artwork.port';
import { ArtCritic } from '@domain/artwork/critic.entity';
import { Descriptions } from '@domain/artwork/descriptions.entity';
import { environment } from '@environments/environment';
import { SessionQuery } from '@shared/store/session.query';
import { SessionStore } from '@shared/store/session.store';
import { ApiResponse } from '@shared/types/api-response.type';
import CommonUtils from '@shared/utils/common.utils';
import DateUtils from '@shared/utils/date.utils';
import {
  catchError,
  distinctUntilChanged,
  EMPTY,
  filter,
  finalize,
  from,
  map,
  merge,
  Observable,
  of,
  OperatorFunction,
  scan,
  shareReplay,
  startWith,
  switchMap,
  tap,
  timeout,
} from 'rxjs';

// Smallest first, because the race only ever replaces what is on screen with
// something better. The order changed when the certificates moved on chain:
// `thumbnailUrl` used to be Alchemy's cached thumbnail and is now the two
// kilobytes carried inside the token itself, roughly 112px — the smallest image
// there is, rather than a middling one. Left where it was, it outranked the
// backend's 360px thumbnail and the page visibly got worse as it loaded.
export enum PreviewQuality {
  /** ~112px, inside the token. No request: it is already in the page. */
  NFT_THUMBNAIL = 1,
  /** ~360px, from the api, inlined into the prerendered html. */
  BACKEND_THUMBNAIL = 2,
  /** ~1000px, on Arweave. */
  NFT_CACHED = 3,
}

interface PreviewCandidate {
  url: string | null;
  quality: number;
}

// The catalogue, handed from the build to the browser through the page itself.
const ART_PIECES_KEY = makeStateKey<Nft[]>('artPieces');

/**
 * How long a build waits on the backend for one artwork's extras.
 *
 * Angular gives each prerendered route a fixed budget and fails the route when
 * it runs out, which fails the build. Three hundred and eighty-eight pages ask
 * for a description and an essay each, so a slow spell was taking whole deploys
 * down. A page without its essay is worth having; a failed deploy is not.
 */
const PRERENDER_FETCH_TIMEOUT_MS = 8000;

/**
 * The catalogue, fetched once for a whole build.
 *
 * Every artwork page needs the whole catalogue, and each one used to ask for it
 * again: three hundred and ninety requests for the same 430 kB document, over
 * one deploy. Most arrived. Sixty did not, and a page whose catalogue never came
 * fell back to an empty store and was written out with no painting on it at all
 * — no title, no image, nothing but the chrome. Google found them, could not
 * tell thirty-four of them apart, and chose its own canonical for one.
 *
 * Prerendering runs in one process, so one request answers all of them. It is
 * kept here rather than in the service because the service is built per page.
 * Browsers never touch it: there the catalogue arrives in the page itself,
 * through the transfer state.
 */
let catalogueForThisBuild: Observable<Nft[]> | null = null;

export class ArtworkInfraService extends Artwork implements ArtworkPort {
  private http = inject(HttpClient);
  private sessionStore = inject(SessionStore);
  private sessionQuery = inject(SessionQuery);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private transferState = inject(TransferState);
  private router = inject(Router);

  getArtPiecesObservable(): Observable<Nft[]> {
    const transferred = this.takeTransferredArtPieces();
    if (transferred) {
      // Exactly what the build rendered this page's grid from. Using it makes
      // the browser's first render identical to the served markup, so
      // hydration keeps the tiles instead of tearing them down and building
      // them again — which is what emptied every square for a moment.
      this.saveNftsLocally(transferred);
      return of(transferred);
    }

    if (!this.shouldRefetchCatalogue()) {
      return this.sessionQuery.getArtPiecesObservable;
    }

    // In the browser the page and the title strategy both ask on the same load;
    // sharing the in-flight request keeps it to one ~521 KiB download instead of
    // two. The build has its own one-request sharing below (catalogueForThisBuild).
    const apiCall$ = this.isBrowser
      ? this.sharedSnapshot()
      : this.rawSnapshot().pipe(catchError(() => this.sessionQuery.getArtPiecesObservable));

    // Prerendering waits on HTTP but not on an arbitrary promise, so the
    // dynamic import below can still be in flight when the page is written out
    // — which is how the built /artworks came to contain a spinner and no
    // artworks at all. The build has the network and wants the real catalogue
    // anyway; the bundled fallback exists to give a browser something instant.
    //
    // Asked for once and shared by every page of the build. `shareReplay` keeps
    // the answer rather than the request, so pages rendered later read it
    // without going near the network — and, more to the point, without the
    // chance of being the one request that times out.
    if (!this.isBrowser) {
      catalogueForThisBuild ??= apiCall$.pipe(shareReplay({ bufferSize: 1, refCount: false }));
      return catalogueForThisBuild;
    }

    if (this.sessionQuery.selectArtPieces.length) {
      // Stale-but-real persisted data beats the bundled fallback:
      // show it immediately while the API call refreshes it.
      return apiCall$.pipe(startWith(this.sessionQuery.selectArtPieces));
    }

    return this.getFallbackArtworks().pipe(
      // Put the fallback in the store (WITHOUT lastArtPiecesUpdate, so it
      // never counts as fresh) because menus and lookups read from the store.
      tap((fallbackNfts) => this.sessionStore.update({ artPieces: fallbackNfts })),
      switchMap((fallbackNfts) => apiCall$.pipe(startWith(fallbackNfts)))
    );
  }

  // The snapshot request itself, storing what it returns. Shared by sharedSnapshot
  // (browser) and wrapped by catalogueForThisBuild (prerender).
  private rawSnapshot(): Observable<Nft[]> {
    return this.http.get<ApiResponse<Nft[]>>(`${environment.backendUrl}nfts-snapshot`).pipe(
      this.extractData<Nft[]>([]),
      tap((nfts) => {
        this.saveNftsLocally(nfts);
        this.transferArtPieces(nfts);
      })
    );
  }

  // One in-flight snapshot for all concurrent browser callers; cleared when it
  // settles so a later refresh fetches again. Each caller keeps its own fallback
  // to the store, so one subscriber's error does not deny the others their data.
  private inFlightSnapshot: Observable<Nft[]> | null = null;
  private sharedSnapshot(): Observable<Nft[]> {
    this.inFlightSnapshot ??= this.rawSnapshot().pipe(
      finalize(() => (this.inFlightSnapshot = null)),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    return this.inFlightSnapshot.pipe(catchError(() => this.sessionQuery.getArtPiecesObservable));
  }

  /**
   * Hands the catalogue to the browser through the page, but only on the pages
   * built around the whole grid.
   *
   * It is ~430kB. Carrying it on all 386 prerendered pages to spare a request
   * would be a bad trade; carrying it on the two that render every artwork is
   * how those pages avoid rebuilding their grid the moment they load.
   */
  private transferArtPieces(nfts: Nft[]): void {
    if (this.isBrowser || !nfts.length) return;
    const path = this.router.url.split('?')[0].replace(/\/+$/, '');
    if (path !== '/artworks' && path !== '/es/artworks') return;
    this.transferState.set(ART_PIECES_KEY, nfts);
  }

  private takeTransferredArtPieces(): Nft[] | null {
    if (!this.isBrowser || !this.transferState.hasKey(ART_PIECES_KEY)) return null;
    const nfts = this.transferState.get(ART_PIECES_KEY, []);
    // Read once: a later navigation should ask the API rather than replay a
    // catalogue that was current when the page was built.
    this.transferState.remove(ART_PIECES_KEY);
    return nfts.length ? nfts : null;
  }

  private getFallbackArtworks(): Observable<Nft[]> {
    return from(import('./constants/artworks-fallback.constants')).pipe(
      map((m) => m.FALLBACK_ARTWORKS_API_CALL.data ?? [])
    );
  }

  getArtPieceDescriptions(tokenId: string): Observable<Descriptions | null> {
    return this.http
      .get<ApiResponse<Descriptions>>(`${environment.backendUrl}descriptions/${tokenId}`)
      .pipe(
        this.extractData<Descriptions | null>(null),
        this.giveUpDuringBuild(),
        catchError(() => of(null))
      );
  }

  /**
   * The artwork's published essay, or null when there is not one to read.
   *
   * Null covers two cases the public route deliberately does not tell apart:
   * no essay has been written, and the one written is still a draft the artist
   * has not been over. Both answer 404, and neither is anything a reader is
   * waiting on — so this asks once and takes the answer.
   *
   * The build asks exactly the same question. There used to be a `generate`
   * parameter here to stop a build commissioning 186 essays; the route writes
   * nothing for anybody now, so there is nothing left to ask it not to do.
   */
  getArtPieceCritic(tokenId: string): Observable<ArtCritic | null> {
    return this.http
      .get<ApiResponse<ArtCritic>>(`${environment.backendUrl}critics/${tokenId}`)
      .pipe(
        this.extractData<ArtCritic | null>(null),
        this.giveUpDuringBuild(),
        catchError(() => of(null))
      );
  }

  /**
   * The same essay, with whether it has been edited, for the artist alone.
   *
   * A separate route rather than a flag on the public one: the backend can only
   * answer this for a request it has authenticated, and asking somewhere else
   * makes that impossible to forget.
   */
  getArtPieceCriticWithEdits(tokenId: string, token: string): Observable<ArtCritic | null> {
    return this.http
      .get<ApiResponse<ArtCritic>>(`${environment.backendUrl}critics/${tokenId}/edits`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .pipe(
        this.extractData<ArtCritic | null>(null),
        catchError(() => of(null))
      );
  }

  /** Replaces one language's text with the artist's own. */
  editArtPieceCritic(
    tokenId: string,
    lang: string,
    body: string,
    token: string
  ): Observable<ArtCritic | null> {
    return this.http
      .patch<ApiResponse<ArtCritic>>(
        `${environment.backendUrl}critics/${tokenId}`,
        { lang, body },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      .pipe(this.extractData<ArtCritic | null>(null));
  }

  /** Bounds a build's wait on the backend. Does nothing in a browser. */
  private giveUpDuringBuild<T>(): OperatorFunction<T, T> {
    return (source) => (this.isBrowser ? source : source.pipe(timeout(PRERENDER_FETCH_TIMEOUT_MS)));
  }

  // Unwraps an ApiResponse, falling back when the call was not successful
  private extractData<T>(fallback: T): OperatorFunction<ApiResponse<T>, T> {
    return map((res) => (res.success && res.data ? res.data : fallback));
  }

  getNftByIdObservable(id: string): Observable<Nft | null> {
    return this.sessionQuery.getArtPiecesObservable.pipe(map((nfts) => this.getNftById(id, nfts)));
  }

  getArtworkViewsObservable(tokenId: string): Observable<Array<Nft>> {
    return this.getNftByIdObservable(tokenId).pipe(
      switchMap((nft) => {
        if (!nft) {
          return this.getArtPiecesObservable().pipe(
            switchMap((nfts) => {
              const foundNft = this.getNftById(tokenId, nfts);
              if (!foundNft?.name) return of([]);
              return of(this.getArtByTitle(foundNft.name, nfts));
            })
          );
        }
        return of(this.getArtByTitle(nft.name!, this.sessionQuery.selectArtPieces));
      })
    );
  }

  getAvailableOptimalUrl(nft: Nft): Observable<string> {
    return this.getLocalCachedThumbnail(nft.tokenId).pipe(
      switchMap((cachedUrl) => {
        if (cachedUrl) {
          return of(cachedUrl);
        } else {
          return this.fetchRemoteThumbnail(nft.tokenId).pipe(
            // Without this, a failed request (e.g. a CORS rejection) errors
            // the whole observable instead of reaching the fallback below,
            // leaving the tile's thumbnail permanently unset.
            catchError(() => of(null)),
            map((fetched) => fetched || nft.image.thumbnailUrl || nft.image.originalUrl!)
          );
        }
      })
    );
  }

  // Races every available source for an artwork image and emits the urls as
  // they arrive, in strictly increasing quality: backend thumbnail (or its
  // session cache), then the NFT's own thumbnailUrl and cachedUrl. Sources
  // that resolve late with a lower quality than what is already displayed
  // are discarded. The multi-MB originalUrl is intentionally not part of the
  // race: the viewer's <img> downloads it in parallel as the final step.
  getProgressiveImageUrls(nft: Nft, thumbnailOnly = false): Observable<string> {
    const backendThumbnail$ = this.getLocalCachedThumbnail(nft.tokenId).pipe(
      switchMap((cachedUrl) =>
        cachedUrl ? of(cachedUrl) : this.fetchRemoteThumbnail(nft.tokenId)
      ),
      catchError(() => of(null)),
      map((url) => ({ url, quality: PreviewQuality.BACKEND_THUMBNAIL }))
    );
    const nftThumbnail$ = this.preloadImage(nft.image?.thumbnailUrl).pipe(
      map((url) => ({ url, quality: PreviewQuality.NFT_THUMBNAIL }))
    );
    const sources = [backendThumbnail$, nftThumbnail$];
    if (!thumbnailOnly) {
      // cachedUrl is the web-sized copy on Arweave, under a hundred kilobytes;
      // callers wanting only a quick preview (thumbnailOnly) skip it. The
      // full-resolution original is still not in the race — the viewer's <img>
      // fetches it in parallel and it lands last, which is what should happen.
      const nftCached$ = this.preloadImage(nft.image?.cachedUrl).pipe(
        map((url) => ({ url, quality: PreviewQuality.NFT_CACHED }))
      );
      sources.push(nftCached$);
    }

    return merge(...sources).pipe(
      scan(
        (best: PreviewCandidate, candidate: PreviewCandidate) =>
          candidate.url && candidate.quality > best.quality ? candidate : best,
        { url: null, quality: 0 }
      ),
      map(({ url }) => url),
      filter((url): url is string => !!url),
      distinctUntilChanged()
    );
  }

  // Downloads an image off-screen and emits its url once it is ready to be
  // displayed. Unsubscribing aborts the in-flight download.
  // No-op when the pages are prerendered: there is no Image to decode into,
  // and a build has no screen to show a preview on.
  private preloadImage(url: string | undefined): Observable<string> {
    if (!url || typeof Image === 'undefined') return EMPTY;
    return new Observable<string>((subscriber) => {
      const img = new Image();
      let cancelled = false;
      img.src = url;
      // decode(), not onload: onload only means the bytes arrived. Handing a
      // url that has not been rasterised to the visible <img> clears whatever
      // it was showing while the browser decodes the new one — the blank
      // between one image and the next. Waiting for the bitmap makes the swap
      // a single frame.
      img
        .decode()
        .then(() => {
          if (cancelled) return;
          subscriber.next(url);
          subscriber.complete();
        })
        .catch(() => {
          // Failed, or aborted by the teardown below.
          if (!cancelled) subscriber.complete();
        });
      return () => {
        cancelled = true;
        if (!img.complete) img.src = '';
      };
    });
  }

  /**
   * Where this painting has been found on the internet — asked for from a
   * browser and never from a build.
   *
   * A build renders 186 artwork pages, and this used to be asked once for each
   * of them. While the endpoint behind it re-ran the reverse image search when
   * its answer had aged, that made every build 186 billed Google calls, and
   * several days of building ran up a bill of about ninety euros before anyone
   * looked at the meter.
   *
   * The endpoint no longer searches, so this is cheap again — and it is still
   * refused here, because "the endpoint is cheap today" is a fact about today.
   * Nothing a build does can put a cost on that path if a build never takes
   * it. The list is not in the prerendered page either way: it lives behind a
   * button, in a dialog, which nothing without javascript can open.
   */
  getLinks(tokenId: string): Observable<string[]> {
    if (!this.isBrowser) return of([]);

    return this.http
      .get<ApiResponse<string[]>>(environment.backendUrl + 'vision/search/' + tokenId)
      .pipe(
        this.extractData<string[]>([]),
        catchError(() => of([]))
      );
  }

  /**
   * Which artworks have been gone over by hand, as one answer for the lot.
   *
   * A map rather than a list, because the catalogue asks the question of every
   * tile it draws. An artwork with no essay at all is simply absent, which
   * reads the same as not edited and is the truth.
   */
  getEditedCritics(token: string): Observable<Map<string, boolean>> {
    return this.http
      .get<ApiResponse<Array<{ tokenId: string; edited: boolean }>>>(
        `${environment.backendUrl}critics/edits`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      .pipe(
        this.extractData<Array<{ tokenId: string; edited: boolean }>>([]),
        map((entries) => new Map(entries.map((entry) => [entry.tokenId, entry.edited]))),
        catchError(() => of(new Map<string, boolean>()))
      );
  }

  getAvailableYears(): Set<number> {
    return this.getYears(this.sessionQuery.selectArtPieces);
  }

  saveNftsLocally(nfts: Array<Nft>): void {
    this.sessionStore.update({
      artPieces: nfts,
      lastArtPiecesUpdate: new Date(),
    });
  }

  /**
   * Re-reads the catalogue into the store now, past the freshness window, so a
   * painting just minted or corrected shows in the lists without a reload.
   *
   * Best-effort and browser-only: the backend has already rebuilt its snapshot
   * by the time this is called (the mint and correct flows wait on it), so this
   * only brings the browser's copy level. A refetch that fails leaves the list
   * as it was — which is the behaviour this replaces.
   */
  refreshCatalogue(): void {
    if (!this.isBrowser) return;
    this.http
      .get<ApiResponse<Nft[]>>(`${environment.backendUrl}nfts-snapshot`)
      .pipe(
        this.extractData<Nft[]>([]),
        catchError(() => of<Nft[]>([]))
      )
      .subscribe((nfts) => {
        if (nfts.length) this.saveNftsLocally(nfts);
      });
  }

  private getLocalCachedThumbnail(tokenId: string): Observable<string | null> {
    const cachedThumbnail = this.sessionQuery.getThumbnailByTokenId(tokenId);
    return of(cachedThumbnail ? CommonUtils.composeImgSrc(cachedThumbnail.thumbnail) : null);
  }

  private fetchRemoteThumbnail(tokenId: string): Observable<string | null> {
    return this.http
      .get<ApiResponse<NftThumbnail>>(`${environment.backendUrl}nft-thumbnails/${tokenId}`)
      .pipe(
        tap((res) => {
          if (res.success && res.data) {
            const kept = res.data;
            // One entry per painting. This appended unconditionally, so a
            // thumbnail fetched again — a miss on an entry that is there but
            // carries no image — was added a second time and found first
            // thereafter.
            const others = this.sessionQuery
              .getValue()
              .imageCache.filter((one) => one?.tokenId !== kept.tokenId);
            this.sessionStore.update({ imageCache: [...others, kept] });
          }
        }),
        map((res) => (res.data ? CommonUtils.composeImgSrc(res.data?.thumbnail) : null))
      );
  }

  private shouldRefetchCatalogue(): boolean {
    const daysBeforeExpireData = 7;
    return (
      !this.sessionQuery.selectArtPieces.length ||
      !this.sessionQuery.selectLastArtPiecesUpdate ||
      DateUtils.olderThanNDays(this.sessionQuery.selectLastArtPiecesUpdate, daysBeforeExpireData)
    );
  }
}
