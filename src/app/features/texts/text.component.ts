import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { isRef, paragraphs, Segment } from '@domain/texts/footnotes';
import { versionIn } from '@domain/texts/text.entity';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { LanguageUrlService } from '@shared/services/language-url.service';
import { SeoTitleStrategy } from '@shared/services/seo-title.strategy';
import { TextsService } from '@shared/services/texts.service';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';
import { TextFormDialogComponent } from './text-form-dialog.component';

/**
 * One text he wrote, in full, at /texts/:slug.
 *
 * The body is his prose with footnotes called out by number; the page renders
 * those as links down to the notes, and signs the piece with his name — the
 * same byline on every text, since there is one author. The version shown is
 * the one in the page's language, which is why the page exists twice, at
 * /texts/:slug and /es/texts/:slug.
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
  private readonly auth = inject(AdminAuthService);
  private readonly dialog = inject(MatDialog);
  private readonly seo = inject(SeoTitleStrategy);

  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')),
    { initialValue: '' }
  );

  readonly text = computed(() => this.texts.text(this.slug()));

  readonly version = computed(() => {
    const text = this.text();
    return text ? versionIn(text, this.language.contentLanguage()) : undefined;
  });

  readonly paragraphs = computed(() => {
    const version = this.version();
    return version ? paragraphs(version.body) : [];
  });

  readonly footnotes = computed(() => this.version()?.footnotes ?? []);

  readonly back = computed(() => this.language.link('texts'));
  readonly mine = computed(() => this.auth.isAdmin());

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

/** The opening of the body as a one-line description, markers stripped. */
function excerpt(body: string): string {
  const plain = body
    .replace(/\[\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > 160 ? `${plain.slice(0, 157).trimEnd()}…` : plain;
}
