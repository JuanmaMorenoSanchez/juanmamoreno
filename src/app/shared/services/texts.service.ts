import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { PLATFORM_ID, Injectable, computed, inject, signal } from '@angular/core';
import { Footnote, PublishedText, TextLang } from '@domain/texts/text.entity';
import { TEXTS_AT_LAST_BUILD } from '@domain/texts/texts-fallback.constants';
import { environment } from '@environments/environment';
import { inside, type ApiResponse } from '@shared/types/api-response.type';
import { firstValueFrom } from 'rxjs';
import { AdminAuthService } from './admin-auth.service';

/** What the admin form sends: one language, which the api translates. */
export interface WriteText {
  title: string;
  body: string;
  footnotes: Footnote[];
  lang: TextLang;
}

/**
 * The texts the artist has written, served at /texts and /texts/:slug.
 *
 * Like the cv, the list is the api's and the build writes down its answer, so
 * every text page is whole in the html before any request is sent — read
 * without javascript, which is the premise of the site. A text written since
 * appears a moment later. Writing goes behind his wallet; the api verifies the
 * same credential and does the translation.
 */
@Injectable({ providedIn: 'root' })
export class TextsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AdminAuthService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly known = signal<readonly PublishedText[]>(TEXTS_AT_LAST_BUILD);
  private asked: Promise<void> | null = null;

  /** Every published text, as the site currently understands it. */
  readonly texts = computed(() => this.known());

  /** One text by its slug, or nothing if there is none. */
  public text(slug: string): PublishedText | undefined {
    return this.known().find((one) => one.slug === slug);
  }

  /**
   * Brings the site up to date with the api, once per visit. Never throws and
   * never empties what the build wrote down: a text a build old is a better
   * answer than none.
   */
  public async refresh(): Promise<void> {
    if (!this.isBrowser) return;
    this.asked ??= this.ask();
    return this.asked;
  }

  /** Writes a new text. The api fixes its slug and translates the other language. */
  public async create(written: WriteText): Promise<PublishedText> {
    const created = inside<PublishedText>(
      await firstValueFrom(
        this.http.post<ApiResponse<PublishedText>>(
          `${environment.backendUrl}texts`,
          written,
          this.asHim()
        )
      )
    );
    await this.reread();
    return created;
  }

  /** Rewrites one. The slug never moves, so a published url stays good. */
  public async update(slug: string, written: WriteText): Promise<PublishedText> {
    const edited = inside<PublishedText>(
      await firstValueFrom(
        this.http.put<ApiResponse<PublishedText>>(
          `${environment.backendUrl}texts/${slug}`,
          written,
          this.asHim()
        )
      )
    );
    await this.reread();
    return edited;
  }

  /** Takes a text down. */
  public async remove(slug: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<ApiResponse<void>>(`${environment.backendUrl}texts/${slug}`, this.asHim())
    );
    await this.reread();
  }

  private async reread(): Promise<void> {
    this.asked = this.ask();
    return this.asked;
  }

  private asHim(): { headers: Record<string, string> } {
    const token = this.auth.bearerToken();
    return { headers: token ? { Authorization: `Bearer ${token}` } : {} };
  }

  private async ask(): Promise<void> {
    try {
      const texts = inside<PublishedText[]>(
        await firstValueFrom(
          this.http.get<ApiResponse<PublishedText[]>>(`${environment.backendUrl}texts`)
        )
      );
      if (Array.isArray(texts)) this.known.set(texts);
    } catch {
      // The build's copy stands. A texts page is not worth emptying over a
      // request that did not arrive.
    }
  }
}
