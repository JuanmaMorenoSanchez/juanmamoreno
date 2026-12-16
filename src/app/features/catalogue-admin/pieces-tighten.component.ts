import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { environment } from '@environments/environment';
import { inside } from '@shared/types/api-response.type';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { firstValueFrom } from 'rxjs';

/** What the one-shot pass reports back. */
interface Tightened {
  scanned: number;
  cropped: number;
  bytesSaved: number;
}

/**
 * Cropping the transparent padding off kept pictures saved before the engine
 * did it on the way in.
 *
 * One button, one admin POST: the work is the backend's — it reads every kept
 * picture, trims the empty border off the ones that have one, and corrects
 * their records. Unlike the subjects backfill this drives no model and loops
 * over nothing here, so there is nothing to show but the tally it answers with.
 * Run once; new pieces arrive already cropped.
 */
@Component({
  selector: 'app-pieces-tighten',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pieces-tighten">
      <button type="button" (click)="run()" [disabled]="running()">
        {{ running() ? 'Cropping…' : 'Crop transparent padding off old pieces' }}
      </button>
      @if (done(); as result) {
        <p class="tally">
          cropped {{ result.cropped }} of {{ result.scanned }}, {{ megabytes(result.bytesSaved) }}
          MB saved
        </p>
      }
      @if (failed(); as reason) {
        <p class="trouble">{{ reason }}</p>
      }
    </div>
  `,
})
export class PiecesTightenComponent {
  private readonly http = inject(HttpClient);
  private readonly admin = inject(AdminAuthService);

  protected readonly running = signal(false);
  protected readonly done = signal<Tightened | null>(null);
  protected readonly failed = signal<string | null>(null);

  protected megabytes(bytes: number): string {
    return (bytes / (1024 * 1024)).toFixed(1);
  }

  protected async run(): Promise<void> {
    if (this.running()) return;
    this.running.set(true);
    this.done.set(null);
    this.failed.set(null);
    try {
      this.done.set(
        inside<Tightened>(
          await firstValueFrom(
            this.http.post<unknown>(`${environment.backendUrl}atelier-pieces/tighten`, null, {
              headers: { Authorization: `Bearer ${this.admin.bearerToken() ?? ''}` },
            })
          )
        )
      );
    } catch (error) {
      this.failed.set(error instanceof Error ? error.message : 'the pieces could not be cropped');
    } finally {
      this.running.set(false);
    }
  }
}
