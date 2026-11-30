import {
  AfterViewInit,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  makeStateKey,
  PLATFORM_ID,
  signal,
  TransferState,
  ViewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ParallaxTiltDirective } from '@shared/directives/parallax-tilt.directive';
import { VersionService } from '@shared/services/version.service';
import { APP_VERSION } from '../../../version';
import { Nft } from '@domain/artwork/artwork.entity';
import { ARTWORK_PORT } from '@domain/artwork/artwork.token';
import { HeroTitleService } from '@shared/services/hero-title.service';
import { LanguageUrlService } from '@shared/services/language-url.service';
import { TranslatePipe } from '@ngx-translate/core';
import { environment } from '@environments/environment';
import { Subscription, takeLast } from 'rxjs';

// The one painting the landing page shows, carried from the build into the page
// so the browser renders the hero without first fetching the catalogue.
const FEATURED_KEY = makeStateKey<Nft | null>('homeFeatured');

/**
 * Editorial landing page: the artist's name, a one-line statement, a single
 * featured painting and the primary entries (Paintings / About / Contact, plus
 * CV and Generative). It deliberately loads only one artwork image, not the
 * whole catalogue, so the first paint is cheap — the full grid lives at
 * /artworks.
 *
 * While its hero name is on screen the top bar's duplicate brand is hidden (via
 * HeroTitleService), so the title never appears twice at once.
 */
@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
  imports: [RouterLink, TranslatePipe, ParallaxTiltDirective],
})
export class HomeComponent implements AfterViewInit {
  // Printed small at the foot of the page: this build, and the build of the
  // backend answering it.
  protected readonly appVersion = APP_VERSION;
  protected readonly apiVersion = inject(VersionService).apiVersion;

  private artworkService = inject(ARTWORK_PORT);
  private heroTitle = inject(HeroTitleService);
  private lang = inject(LanguageUrlService);
  private host = inject(ElementRef<HTMLElement>);
  private transferState = inject(TransferState);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  // The build renders the hero from the whole catalogue, but carries only the
  // one featured painting into the page — a kilobyte, not the 430kB snapshot —
  // so the browser knows which painting to show the instant it hydrates,
  // without waiting for the catalogue request. Read once; the live catalogue
  // takes over as soon as it arrives.
  private readonly transferredFeatured = this.isBrowser
    ? this.transferState.get(FEATURED_KEY, null)
    : null;

  /**
   * The featured painting, at the address for the language being read.
   *
   * Written as "/artwork/5" this was the one link on the site that moved a
   * Spanish reader into English — and the most prominent one there is, since
   * it is most of the landing page. The catalogue grid has always built its
   * links this way; the hero did not.
   */
  protected artworkLink(tokenId: string): string {
    return this.lang.link(`artwork/${tokenId}`);
  }

  @ViewChild('heroTitle') private heroTitleRef!: ElementRef<HTMLElement>;
  private observer?: IntersectionObserver;

  private readonly artPieces = toSignal(this.artworkService.getArtPiecesObservable(), {
    initialValue: [] as Nft[],
  });

  /**
   * The painting on the landing page.
   *
   * One he has chosen, when `homeTokenId` names one, and otherwise the newest
   * frontal view — the automatic pick that keeps the page curated with no
   * upkeep at all, and the right answer whenever he has not said otherwise.
   *
   * A name that is not in the catalogue is ignored rather than obeyed. The
   * catalogue arrives after the page does and a token can be retired, and
   * neither is a reason for the landing page to have no painting on it.
   *
   * Same frontal-view and sort-by-year logic the detail page uses to order
   * pieces, so what counts as "the painting" is decided in one place.
   */
  readonly featured = computed<Nft | undefined>(
    () =>
      this.artworkService.featuredArtwork(this.artPieces(), environment.homeTokenId) ??
      this.transferredFeatured ??
      undefined
  );

  // Blur-up (same idea as the artwork viewer's preview layer): the small
  // thumbnail is shown blurred at full hero size first — fast — then the
  // full-resolution image fades in over it.
  readonly featuredThumb = signal<string | null>(null);
  readonly featuredFull = signal<string | null>(null);
  readonly fullLoaded = signal(false);
  private hiResSub?: Subscription;

  // The src the full <img> renders with. The painting's web copy on Arweave
  // (a url the nft carries) is preferred, so the same src is written into the
  // prerendered html and kept across hydration — the browser downloads the real
  // image early (preconnected, high priority) instead of tearing a server-
  // inlined thumbnail down and rebuilding it. The blur-up ladder is only the
  // fallback, for a painting with no cached copy.
  readonly heroFull = computed(
    () => this.featured()?.image?.cachedUrl ?? this.featuredFull() ?? null
  );

  // Reserves the hero at full size before the low-res preview arrives, which
  // would otherwise shrink the frame to the thumbnail's natural size.
  private readonly decodedAspect = signal<number | null>(null);
  readonly featuredAspect = computed(
    () => this.decodedAspect() ?? this.artworkService.getAspectRatio(this.featured())
  );
  readonly frameWidth = computed(() => `min(90vw, 34rem, calc(60vh * ${this.featuredAspect()}))`);

  constructor() {
    // Optimistic: on this page the hero name is on screen from the start, so
    // claim it up front to avoid a flash of the top-bar brand before the
    // observer's first callback; the observer refines it thereafter.
    this.heroTitle.visible.set(true);

    inject(DestroyRef).onDestroy(() => {
      this.observer?.disconnect();
      this.hiResSub?.unsubscribe();
      this.heroTitle.visible.set(false);
    });

    // During the build, once the catalogue has settled which painting this is,
    // write it into the page so the browser hydrates the hero without the
    // catalogue. Only the fields the hero reads, and the Arweave url rather than
    // the inlined thumbnail the nft also carries — a kilobyte, not twenty.
    // No-op in the browser, where the live catalogue is the source.
    effect(() => {
      const nft = this.featured();
      if (!this.isBrowser && nft) {
        this.transferState.set(FEATURED_KEY, {
          ...nft,
          image: { cachedUrl: nft.image?.cachedUrl },
        } as Nft);
      }
    });

    // Thumbnail tier first (small, fast); once its race has settled, load the
    // full-resolution image to override the blurred preview. Cleanup drops the
    // subscriptions if the pick changes (e.g. the fallback catalogue is
    // replaced by server data).
    effect((onCleanup) => {
      const nft = this.featured();
      this.featuredThumb.set(null);
      this.featuredFull.set(null);
      this.fullLoaded.set(false);
      this.decodedAspect.set(null);
      this.hiResSub?.unsubscribe();
      if (!nft) return;
      const thumbSub = this.artworkService.getProgressiveImageUrls(nft, true).subscribe({
        next: (url) => this.featuredThumb.set(url),
        // complete fires once the thumbnail sources settle (loaded or not), so
        // the full image loads even if no thumbnail was available.
        complete: () => this.loadFullImage(nft),
      });
      onCleanup(() => {
        thumbSub.unsubscribe();
        this.hiResSub?.unsubscribe();
      });
    });
  }

  private loadFullImage(nft: Nft): void {
    this.hiResSub = this.artworkService
      .getProgressiveImageUrls(nft)
      .pipe(takeLast(1)) // only the highest-quality url, once the race settles
      .subscribe((url) => this.featuredFull.set(url));
  }

  onFullLoad(event: Event): void {
    this.fullLoaded.set(true);
    const img = event.target as HTMLImageElement;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      this.decodedAspect.set(img.naturalWidth / img.naturalHeight);
    }
  }

  ngAfterViewInit(): void {
    // No IntersectionObserver while prerendering, and nothing scrolls past the
    // hero in a build for it to report on.
    if (typeof IntersectionObserver === 'undefined') return;
    this.observer = new IntersectionObserver(([entry]) => {
      this.heroTitle.visible.set(entry.isIntersecting);
    });
    this.observer.observe(this.heroTitleRef.nativeElement);

    // The prerendered hero image can finish decoding before Angular attaches its
    // (load) listener, in which case the event never fires and the fade-in is
    // stuck at opacity 0. If it is already there, run the same handler now.
    const full = this.host.nativeElement.querySelector('.home-featured-image--full') as
      | HTMLImageElement
      | null;
    if (full?.complete && full.naturalWidth > 0) this.onFullLoad({ target: full } as unknown as Event);
  }
}
