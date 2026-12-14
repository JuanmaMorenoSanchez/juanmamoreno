import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Descriptions, TranslatedDescription } from '@domain/artwork/descriptions.entity';
import { Nft } from '@domain/artwork/artwork.entity';
import { environment } from '@environments/environment';
import { inside } from '@shared/types/api-response.type';
import { AtelierEngineService } from '@features/atelier/engine.service';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { firstValueFrom } from 'rxjs';

/** The brief for one painting: the prompts, its frontal view, and what is stored. */
interface SubjectsBrief {
  en: string;
  es: string;
  images: string[];
  descriptions: Descriptions | null;
}

/** What happened to one painting, for the tally. */
type Outcome = 'wrote' | 'skipped' | 'nothing';

/**
 * Writing the subjects of every painting that lacks them, on this machine.
 *
 * The backfill the subjects feature needs: a painting is findable by the deer
 * and the pool in it only once the words are stored, and the hundred and
 * eighty-six minted before the feature have none. The same button writes the
 * subjects of a painting minted since — run it again and it writes only the new
 * one, because it skips whatever already has them.
 *
 * It is the browser's job for the same reason the essay is: the model runs on
 * his machine and the store is Cloud Run's, and only the page can reach both.
 * The loop per painting is the essay's, shorter:
 *
 *     the prompts, the painting and its stored description, from the backend
 *       -> skip it if its subjects are already written
 *       -> otherwise the model on this machine lists them, per language
 *       -> stored beside the description that was already there
 *
 * The stored description is read, never generated — the brief reads it rather
 * than the lazily-generating public route, so a run over the whole catalogue
 * cannot bill a Gemini call per painting. A painting with no description yet is
 * left for its page to write one first, and reported, not guessed at.
 */
@Component({
  selector: 'app-subjects-backfill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="subjects-backfill">
      @if (!running()) {
        <button type="button" (click)="run()" [disabled]="engine.unreachable()">
          Write missing subjects
        </button>
        @if (engine.unreachable()) {
          <span class="trouble">Start the atelier engine first.</span>
        }
      } @else {
        <button type="button" (click)="halt()">Stop</button>
        <span class="stage">{{ done() }}/{{ total() }} — {{ stage() }}</span>
      }
      @if (done() > 0) {
        <p class="tally">
          wrote {{ wrote() }}, skipped {{ skipped() }}, no description yet {{ absent() }}@if (
            failed().length
          ) {, failed {{ failed().length }}}
        </p>
      }
      @for (fail of failed(); track fail.tokenId) {
        <p class="trouble">#{{ fail.tokenId }}: {{ fail.reason }}</p>
      }
    </div>
  `,
})
export class SubjectsBackfillComponent {
  readonly paintings = input.required<Nft[]>();

  private readonly http = inject(HttpClient);
  private readonly admin = inject(AdminAuthService);
  protected readonly engine = inject(AtelierEngineService);

  protected readonly running = signal(false);
  protected readonly stage = signal<string | null>(null);
  protected readonly done = signal(0);
  protected readonly wrote = signal(0);
  protected readonly skipped = signal(0);
  protected readonly absent = signal(0);
  protected readonly failed = signal<{ tokenId: string; reason: string }[]>([]);
  private readonly stopped = signal(false);

  protected readonly total = computed(() => this.paintings().length);

  protected halt(): void {
    this.stopped.set(true);
  }

  private authorised() {
    return { headers: { Authorization: `Bearer ${this.admin.bearerToken() ?? ''}` } };
  }

  /** The whole catalogue, one painting at a time — the card holds one model. */
  protected async run(): Promise<void> {
    if (this.running()) return;
    this.running.set(true);
    this.stopped.set(false);
    this.done.set(0);
    this.wrote.set(0);
    this.skipped.set(0);
    this.absent.set(0);
    this.failed.set([]);

    try {
      for (const nft of this.paintings()) {
        if (this.stopped()) break;
        this.stage.set(nft.name);
        try {
          this.tally(await this.writeOne(nft.tokenId));
        } catch (error) {
          console.error(`subjects for ${nft.tokenId} failed`, error);
          this.failed.update((all) => [...all, { tokenId: nft.tokenId, reason: said(error) }]);
        }
        this.done.update((n) => n + 1);
      }
    } finally {
      this.running.set(false);
      this.stage.set(null);
    }
  }

  private tally(outcome: Outcome): void {
    if (outcome === 'wrote') this.wrote.update((n) => n + 1);
    else if (outcome === 'skipped') this.skipped.update((n) => n + 1);
    else this.absent.update((n) => n + 1);
  }

  /**
   * One painting. Sends every stored language back, not just the ones it wrote:
   * the store replaces the whole description, so a language left out would lose
   * its description. A language that already had subjects keeps them.
   */
  private async writeOne(tokenId: string): Promise<Outcome> {
    const brief = inside<SubjectsBrief>(
      await firstValueFrom(
        this.http.get<unknown>(
          `${environment.backendUrl}descriptions/${tokenId}/subjects-brief`,
          this.authorised()
        )
      )
    );

    const written = (brief.descriptions?.translated ?? []).filter((one) => one.shortDesc?.trim());
    if (!written.length) return 'nothing';
    if (written.every((one) => one.subjects?.length)) return 'skipped';

    const image = brief.images[0];
    const translated: TranslatedDescription[] = [];
    for (const one of written) {
      const subjects = one.subjects?.length
        ? one.subjects
        : toSubjects(await this.engine.describe(one.lang === 'es' ? brief.es : brief.en, image));
      translated.push({ lang: one.lang, shortDesc: one.shortDesc, subjects });
    }

    await firstValueFrom(
      this.http.post<unknown>(
        `${environment.backendUrl}descriptions/${tokenId}`,
        { translated },
        this.authorised()
      )
    );
    return 'wrote';
  }
}

/** The model's lines into a list; the backend does the rest of the cleaning. */
function toSubjects(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/** The most useful sentence available, whichever layer failed. */
function said(error: unknown): string {
  if (typeof error === 'object' && error && 'error' in error) {
    const inner = (error as { error?: { message?: string } }).error;
    if (inner?.message) return inner.message;
  }
  return error instanceof Error ? error.message : 'the subjects could not be written';
}
