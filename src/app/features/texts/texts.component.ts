import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { previewExcerpt, versionIn } from '@domain/texts/text.entity';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { LanguageUrlService } from '@shared/services/language-url.service';
import { TextsService } from '@shared/services/texts.service';
import { TranslatePipe } from '@ngx-translate/core';
import { TextFormDialogComponent } from './text-form-dialog.component';

/**
 * The texts he has written, each a link to its own page.
 *
 * The list is the api's and the build writes down its answer, so this page is
 * whole in the html before any request is sent. A line in the page's language,
 * the title; the page itself holds the essay. The one person who can write a
 * text gets the button to; everyone else gets the reading list.
 */
@Component({
  selector: 'app-texts',
  templateUrl: './texts.component.html',
  styleUrls: ['./texts.component.scss'],
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslatePipe],
})
export class TextsComponent {
  private readonly texts = inject(TextsService);
  private readonly auth = inject(AdminAuthService);
  private readonly language = inject(LanguageUrlService);
  private readonly dialog = inject(MatDialog);

  /** One line per text — title and the opening of it — in the page's language. */
  readonly items = computed(() =>
    this.texts.texts().map((text) => {
      const version = versionIn(text, this.language.contentLanguage());
      return {
        slug: text.slug,
        title: version?.title ?? text.slug,
        preview: previewExcerpt(version?.body ?? '', 180),
        link: this.language.link(`texts/${text.slug}`),
      };
    })
  );

  /** Whether the one person who can write a text is reading the list. */
  readonly mine = computed(() => this.auth.isAdmin());

  constructor() {
    void this.texts.refresh();
  }

  /** Opens the authoring form for a new text, in a window over the page. */
  public write(): void {
    this.dialog.open(TextFormDialogComponent, {
      data: { slug: null },
      width: '44rem',
      maxWidth: '94vw',
    });
  }

  /** Corrects an existing one in the same window. */
  public edit(slug: string): void {
    this.dialog.open(TextFormDialogComponent, { data: { slug }, width: '44rem', maxWidth: '94vw' });
  }
}
