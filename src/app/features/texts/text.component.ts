import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { blocks, isRef, Segment } from '@domain/texts/footnotes';
import { asFootnote, excerpt, versionIn } from '@domain/texts/text.entity';
import { ARTWORK_PORT } from '@domain/artwork/artwork.token';
import { Nft } from '@domain/artwork/artwork.entity';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { LanguageUrlService } from '@shared/services/language-url.service';
import { SeoTitleStrategy } from '@shared/services/seo-title.strategy';
import { TextsService } from '@shared/services/texts.service';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';
import { TextFormDialogComponent } from './text-form-dialog.component';

/** A paragraph of prose, as the template renders it. */
type ProseBlock = { readonly kind: 'prose'; readonly segments: readonly Segment[] };
/** A section heading, as the template renders it. */
type HeadingBlock = { readonly kind: 'heading'; readonly text: string };
/** An illustration resolved to a painting, as the template renders it. */
interface FigureBlock {
  readonly kind: 'figure';
  readonly image: string;
  readonly title: string;
  readonly link: string;
}
type RenderBlock = ProseBlock | FigureBlock | HeadingBlock;

/** A neighbouring text, to step to from this one. */
interface Neighbour {
  readonly title: string;
  readonly link: string;
}

/**
 * One text he wrote, in full, at /texts/:slug.
 *
 * The body is his prose with footnotes called out by number; the page renders
 * those as links down to the notes, and signs the piece with his name — the
 * same byline on every text, since there is one author. A paragraph that is
 * nothing but `[[n]]` is an illustration — one of his paintings by its catalogue
 * number — resolved against the catalogue and shown inline, linking to the
 * painting. The version shown is the one in the page's language, which is why the
 * page exists twice, at /texts/:slug and /es/texts/:slug.
 */
@Component({
  selector: 'app-text',
  templateUrl: './text.component.html',
  styleUrls: ['./text.component.scss'],
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslatePipe],
})
export class TextComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly texts = inject(TextsService);
  private readonly language = inject(LanguageUrlService);
  private readonly artworks = inject(ARTWORK_PORT);
  private readonly auth = inject(AdminAuthService);
  private readonly dialog = inject(MatDialog);
  private readonly seo = inject(SeoTitleStrategy);

  /** The catalogue, to resolve an illustration's number to a painting. */
  private readonly catalogue = toSignal(this.artworks.getArtPiecesObservable(), {
    initialValue: [] as Nft[],
  });

  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')),
    { initialValue: '' }
  );

  readonly text = computed(() => this.texts.text(this.slug()));

  readonly version = computed(() => {
    const text = this.text();
    return text ? versionIn(text, this.language.contentLanguage()) : undefined;
  });

  /**
   * The body as blocks to render: prose, section headings, and illustrations
   * resolved to a painting. A figure whose number names nothing in the catalogue
   * is left out rather than shown broken — a typo drops the image, not the page.
   */
  readonly blocks = computed<RenderBlock[]>(() => {
    const version = this.version();
    if (!version) return [];
    const byId = new Map(this.catalogue().map((nft) => [nft.tokenId, nft]));
    const out: RenderBlock[] = [];
    for (const block of blocks(version.body)) {
      if (block.kind === 'figure') {
        const figure = this.figureFor(block.artwork, byId);
        if (figure) out.push(figure);
      } else {
        out.push(block);
      }
    }
    return out;
  });

  readonly footnotes = computed(() => (this.version()?.footnotes ?? []).map(asFootnote));

  /** The current page's own path, so a footnote link scrolls here and does not,
   *  resolved against `<base href>`, jump to the site root. The trailing slash
   *  matches the address the router now shows (TrailingSlashUrlSerializer), so a
   *  same-page footnote anchor stays on the page rather than triggering a reload. */
  readonly pagePath = computed(() => `${this.language.link(`texts/${this.slug()}`)}/`);

  readonly back = computed(() => this.language.link('texts'));
  readonly mine = computed(() => this.auth.isAdmin());

  /**
   * The texts either side of this one, to step between them — like the arrows on
   * a painting's page. The order is the list's, so moving through the texts here
   * matches reading down the list.
   */
  readonly neighbours = computed<{ prev: Neighbour | null; next: Neighbour | null }>(() => {
    const all = this.texts.texts();
    const here = all.findIndex((text) => text.slug === this.slug());
    const linkTo = (text: (typeof all)[number]): Neighbour => ({
      title: versionIn(text, this.language.contentLanguage())?.title ?? text.slug,
      link: this.language.link(`texts/${text.slug}`),
    });
    return {
      prev: here > 0 ? linkTo(all[here - 1]) : null,
      next: here >= 0 && here < all.length - 1 ? linkTo(all[here + 1]) : null,
    };
  });

  constructor() {
    void this.texts.refresh();
    // Once the text is known, title the page with it so each essay is its own
    // page to a crawler rather than sharing the generic route title.
    effect(() => {
      const version = this.version();
      if (version)
        this.seo.setPageTitle(version.title, excerpt(version.body), undefined, 'article');
    });
  }

  /** The footnote number of a segment, or null where it is a run of text. */
  protected refOf(segment: Segment): number | null {
    return isRef(segment) ? segment.ref : null;
  }

  /** The text of a segment, or '' where it is a footnote reference. */
  protected textOf(segment: Segment): string {
    return isRef(segment) ? '' : segment.text;
  }

  /** Narrow a block for the template: a prose paragraph, or null. */
  protected asProse(block: RenderBlock): ProseBlock | null {
    return block.kind === 'prose' ? block : null;
  }

  /** Narrow a block for the template: a resolved illustration, or null. */
  protected asFigure(block: RenderBlock): FigureBlock | null {
    return block.kind === 'figure' ? block : null;
  }

  /** Narrow a block for the template: a section heading, or null. */
  protected asHeading(block: RenderBlock): HeadingBlock | null {
    return block.kind === 'heading' ? block : null;
  }

  /** One illustration, resolved to a painting, or null when it names none. */
  private figureFor(tokenId: number, byId: Map<string, Nft>): FigureBlock | null {
    const nft = byId.get(String(tokenId));
    const image = nft?.image.cachedUrl ?? nft?.image.originalUrl ?? nft?.image.thumbnailUrl;
    if (!nft || !image) return null;
    return {
      kind: 'figure',
      image,
      title: nft.name,
      link: this.language.link(`artwork/${tokenId}`),
    };
  }

  public edit(): void {
    const text = this.text();
    if (text) {
      this.dialog.open(TextFormDialogComponent, {
        data: { slug: text.slug },
        width: '44rem',
        maxWidth: '94vw',
      });
    }
  }
}
