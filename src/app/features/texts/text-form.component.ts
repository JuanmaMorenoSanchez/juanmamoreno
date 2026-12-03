import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { asFootnote, Footnote, PublishedText, TextLang, versionIn } from '@domain/texts/text.entity';
import { LanguageUrlService } from '@shared/services/language-url.service';
import { TextsService, WriteText } from '@shared/services/texts.service';
import { TranslatePipe } from '@ngx-translate/core';

/** What a text is being written to, before it is sent. */
interface Draft {
  lang: TextLang;
  title: string;
  body: string;
  footnotes: Footnote[];
}

/**
 * Writing or correcting a text, from the texts pages.
 *
 * He writes one language; the api translates the other on save, so the form
 * takes one title, one body, and the footnotes the body refers to by number.
 * The source language is a choice because he writes in both — most texts in
 * Spanish, some in English — and the translation goes the other way from
 * whichever he picks.
 */
@Component({
  selector: 'app-text-form',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
  ],
  templateUrl: './text-form.component.html',
  styleUrl: './text-form.component.scss',
})
export class TextFormComponent {
  private readonly texts = inject(TextsService);
  private readonly language = inject(LanguageUrlService);
  private readonly router = inject(Router);

  /** The slug being corrected, or null when a new text is being written. */
  readonly slug = input.required<string | null>();

  /** Shut the form, whether anything was written or not. */
  readonly done = output<void>();

  private readonly existing = computed<PublishedText | null>(() => {
    const slug = this.slug();
    return slug ? (this.texts.text(slug) ?? null) : null;
  });

  protected readonly draft = linkedSignal<Draft>(() => from(this.existing()));

  protected readonly saving = signal(false);
  protected readonly failed = signal('');

  /** Whether this is a correction, which is also whether it can be deleted. */
  protected readonly correcting = computed(() => this.existing() !== null);

  /** A title and a body are enough; footnotes are optional. */
  protected readonly ready = computed(() => {
    const draft = this.draft();
    return Boolean(draft.title.trim()) && Boolean(draft.body.trim());
  });

  protected set<K extends keyof Draft>(field: K, value: Draft[K]): void {
    this.draft.update((draft) => ({ ...draft, [field]: value }));
  }

  protected setFootnote(index: number, patch: Partial<Footnote>): void {
    this.draft.update((draft) => {
      const footnotes = [...draft.footnotes];
      footnotes[index] = { ...footnotes[index], ...patch };
      return { ...draft, footnotes };
    });
  }

  protected addFootnote(): void {
    this.draft.update((draft) => ({ ...draft, footnotes: [...draft.footnotes, { text: '' }] }));
  }

  protected removeFootnote(index: number): void {
    this.draft.update((draft) => ({
      ...draft,
      footnotes: draft.footnotes.filter((_, i) => i !== index),
    }));
  }

  protected async save(): Promise<void> {
    if (!this.ready() || this.saving()) return;

    this.saving.set(true);
    this.failed.set('');
    try {
      const written = asWritten(this.draft());
      const slug = this.slug();
      const text = slug ? await this.texts.update(slug, written) : await this.texts.create(written);
      this.done.emit();
      // A new text is worth landing on; a correction stays where he was.
      if (!slug) await this.router.navigateByUrl(this.language.link(`texts/${text.slug}`));
    } catch (error) {
      this.failed.set(refusal(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const slug = this.slug();
    if (!slug || this.saving()) return;

    this.saving.set(true);
    this.failed.set('');
    try {
      await this.texts.remove(slug);
      this.done.emit();
      await this.router.navigateByUrl(this.language.link('texts'));
    } catch (error) {
      this.failed.set(refusal(error));
    } finally {
      this.saving.set(false);
    }
  }
}

/** The text's source-language version as fields, or an empty Spanish draft. */
function from(text: PublishedText | null): Draft {
  if (!text) return { lang: 'es', title: '', body: '', footnotes: [] };
  const version = versionIn(text, text.sourceLang);
  return {
    lang: text.sourceLang,
    title: version?.title ?? '',
    body: version?.body ?? '',
    footnotes: (version?.footnotes ?? []).map(asFootnote),
  };
}

/** The draft as the api takes it: trimmed, empty footnotes dropped, links tidied. */
function asWritten(draft: Draft): WriteText {
  return {
    lang: draft.lang,
    title: draft.title.trim(),
    body: draft.body.trim(),
    footnotes: draft.footnotes
      .map((note) => ({ text: note.text.trim(), url: tidyUrl(note.url) }))
      .filter((note) => note.text)
      .map((note) => (note.url ? { text: note.text, url: note.url } : { text: note.text })),
  };
}

/**
 * A footnote's link, trimmed, or undefined when there is none.
 *
 * A bare host like `example.com` is given `https://` so it opens as a site
 * rather than a path under /texts; anything that already names a scheme
 * (`https:`, `mailto:`) is left as it is.
 */
function tidyUrl(url: string | undefined): string | undefined {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return undefined;
  return /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/** What the api said, where it said anything worth reading; the key otherwise. */
function refusal(error: unknown): string {
  const said = error instanceof HttpErrorResponse ? error.error : null;
  const message = (said as { message?: unknown } | null)?.message;
  const usable =
    typeof message === 'string' && error instanceof HttpErrorResponse && error.status < 500;
  return usable ? (message as string) : 'textsPage.saveFailed';
}
