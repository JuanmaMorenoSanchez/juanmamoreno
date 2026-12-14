import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { Nft } from '@domain/artwork/artwork.entity';
import { Descriptions } from '@domain/artwork/descriptions.entity';
import { AtelierEngineService } from '@features/atelier/engine.service';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { SubjectsBackfillComponent } from './subjects-backfill.component';

/**
 * Writing the subjects of a painting with the model on this machine.
 *
 * The same browser-between-two-services shape the essay has, and what is worth
 * testing is the same: the order, and what it does with a painting that needs
 * nothing, or has no description to hang subjects on, or whose model fails.
 * No model and no backend here — both are stubbed, and what they are asked is
 * the assertion.
 */
describe('SubjectsBackfillComponent', () => {
  const build = (
    options: {
      briefs?: Record<string, Descriptions | null>;
      engine?: (lang: string) => string;
      briefFails?: boolean;
      unreachable?: boolean;
    } = {}
  ) => {
    const posted: Array<{ url: string; body: unknown }> = [];
    const described: string[] = [];
    const briefs = options.briefs ?? {};

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [SubjectsBackfillComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: HttpClient,
          useValue: {
            get: (url: string) => {
              if (options.briefFails) {
                return throwError(() => ({ error: { message: 'no thumbnail' } }));
              }
              const tokenId = url.match(/descriptions\/(\d+)\/subjects-brief/)?.[1] ?? '';
              return of({
                en: 'list EN',
                es: 'list ES',
                images: ['a-jpeg'],
                descriptions: briefs[tokenId] ?? null,
              });
            },
            post: (url: string, body: unknown) => {
              posted.push({ url, body });
              return of({ tokenId: '0', translated: [] });
            },
          },
        },
        {
          provide: AtelierEngineService,
          useValue: {
            unreachable: signal(options.unreachable ?? false),
            describe: (prompt: string) => {
              const lang = prompt === 'list ES' ? 'es' : 'en';
              described.push(lang);
              return Promise.resolve(options.engine ? options.engine(lang) : 'a deer\na pool');
            },
          },
        },
        { provide: AdminAuthService, useValue: { bearerToken: () => 'a-token' } },
      ],
    });

    const fixture = TestBed.createComponent(SubjectsBackfillComponent);
    fixture.componentRef.setInput(
      'paintings',
      Object.keys(briefs).map((tokenId) => ({ tokenId, name: `#${tokenId}` }) as Nft)
    );
    fixture.detectChanges();
    return {
      posted,
      described,
      guts: fixture.componentInstance as unknown as {
        run(): Promise<void>;
        wrote(): number;
        skipped(): number;
        absent(): number;
        failed(): { tokenId: string; reason: string }[];
      },
    };
  };

  const desc = (translated: Descriptions['translated']): Descriptions => ({
    tokenId: '1',
    translated,
  });

  it('writes subjects for a painting that has none, in both stored languages', async () => {
    const { posted, described, guts } = build({
      briefs: {
        '153': desc([
          { lang: 'en', shortDesc: 'A pool.' },
          { lang: 'es', shortDesc: 'Una piscina.' },
        ]),
      },
      engine: (lang) => (lang === 'es' ? 'un ciervo\nuna piscina' : 'a deer\na swimming pool'),
    });

    await guts.run();

    expect(described).toEqual(['en', 'es']);
    expect(guts.wrote()).toBe(1);
    expect(posted[0].url).toContain('descriptions/153');
    expect(posted[0].body).toEqual({
      translated: [
        { lang: 'en', shortDesc: 'A pool.', subjects: ['a deer', 'a swimming pool'] },
        { lang: 'es', shortDesc: 'Una piscina.', subjects: ['un ciervo', 'una piscina'] },
      ],
    });
  });

  it('skips a painting whose subjects are already written, calling no model', async () => {
    const { posted, described, guts } = build({
      briefs: {
        '10': desc([
          { lang: 'en', shortDesc: 'A pool.', subjects: ['a deer'] },
          { lang: 'es', shortDesc: 'Una piscina.', subjects: ['un ciervo'] },
        ]),
      },
    });

    await guts.run();

    expect(described).toEqual([]);
    expect(posted).toEqual([]);
    expect(guts.skipped()).toBe(1);
  });

  it('keeps a language that already had subjects and fills only the one that lacked them', async () => {
    const { posted, described, guts } = build({
      briefs: {
        '10': desc([
          { lang: 'en', shortDesc: 'A pool.', subjects: ['a deer'] },
          { lang: 'es', shortDesc: 'Una piscina.' },
        ]),
      },
      engine: () => 'un ciervo',
    });

    await guts.run();

    expect(described).toEqual(['es']);
    expect(posted[0].body).toEqual({
      translated: [
        { lang: 'en', shortDesc: 'A pool.', subjects: ['a deer'] },
        { lang: 'es', shortDesc: 'Una piscina.', subjects: ['un ciervo'] },
      ],
    });
  });

  it('leaves a painting with no stored description alone, and counts it', async () => {
    const { posted, described, guts } = build({ briefs: { '77': null } });

    await guts.run();

    expect(described).toEqual([]);
    expect(posted).toEqual([]);
    expect(guts.absent()).toBe(1);
  });

  it('records a painting that failed and carries on with the rest', async () => {
    const { guts } = build({
      briefs: {
        '1': null,
        '2': desc([{ lang: 'en', shortDesc: 'A pool.' }]),
      },
      briefFails: true,
    });

    await guts.run();

    expect(guts.failed().length).toBe(2);
    expect(guts.failed()[0].reason).toContain('no thumbnail');
  });
});
