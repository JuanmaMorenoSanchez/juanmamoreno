import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { PiecesTightenComponent } from './pieces-tighten.component';

/**
 * One button, one admin POST. What is worth pinning is that it sends the bearer,
 * shows the tally the backend answers with, and says so when it fails.
 */
describe('PiecesTightenComponent', () => {
  const build = (options: { fails?: boolean } = {}) => {
    const posted: Array<{ url: string; headers: unknown }> = [];

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PiecesTightenComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: HttpClient,
          useValue: {
            post: (url: string, _body: unknown, opts: { headers: unknown }) => {
              posted.push({ url, headers: opts.headers });
              return options.fails
                ? throwError(() => new Error('403'))
                : of({ scanned: 10, cropped: 3, bytesSaved: 2 * 1024 * 1024 });
            },
          },
        },
        { provide: AdminAuthService, useValue: { bearerToken: () => 'a-token' } },
      ],
    });

    const fixture = TestBed.createComponent(PiecesTightenComponent);
    fixture.detectChanges();
    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
    return { fixture, posted, text };
  };

  it('posts to the tighten route with the admin bearer and shows the tally', async () => {
    const { fixture, posted, text } = build();

    await (fixture.componentInstance as unknown as { run: () => Promise<void> }).run();
    fixture.detectChanges();

    expect(posted).toHaveLength(1);
    expect(posted[0].url).toContain('atelier-pieces/tighten');
    expect(posted[0].headers).toEqual({ Authorization: 'Bearer a-token' });
    expect(text()).toContain('cropped 3 of 10');
    expect(text()).toContain('2.0 MB saved');
  });

  it('says so when the backend refuses', async () => {
    const { fixture, text } = build({ fails: true });

    await (fixture.componentInstance as unknown as { run: () => Promise<void> }).run();
    fixture.detectChanges();

    expect(text()).toContain('403');
  });
});
