import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PublishedText } from '@domain/texts/text.entity';
import { ARTWORK_PORT } from '@domain/artwork/artwork.token';
import { Nft } from '@domain/artwork/artwork.entity';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { LanguageUrlService } from '@shared/services/language-url.service';
import { SeoTitleStrategy } from '@shared/services/seo-title.strategy';
import { TextsService } from '@shared/services/texts.service';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import testProviders from '../../../test-providers';
import { TextComponent } from './text.component';

const essay: PublishedText = {
  slug: 'on-images',
  author: 'Juanma Moreno Sánchez',
  sourceLang: 'en',
  versions: [
    {
      lang: 'en',
      title: 'On Images',
      body: 'A first claim[1] and more.\n\nA second paragraph.',
      footnotes: [{ text: 'The first note.', url: 'https://example.com/source' }],
    },
    { lang: 'es', title: 'Sobre las imágenes', body: 'Una afirmación.', footnotes: [{ text: 'La nota.' }] },
  ],
};

/** One painting in the catalogue, enough for an illustration to resolve. */
const painting = {
  tokenId: '197',
  name: 'Umbral',
  image: { cachedUrl: 'https://cdn.test/197.jpg' },
} as unknown as Nft;

function setup(
  slug: string,
  found: PublishedText | undefined,
  admin = false,
  catalogue: Nft[] = [painting]
): ComponentFixture<TextComponent> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [TextComponent],
    providers: [
      ...testProviders,
      provideRouter([]),
      provideTranslateService(),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ slug })) } },
      { provide: TextsService, useValue: { refresh: () => Promise.resolve(), text: () => found } },
      { provide: ARTWORK_PORT, useValue: { getArtPiecesObservable: () => of(catalogue) } },
      {
        provide: LanguageUrlService,
        useValue: { contentLanguage: () => 'en', link: (p = '') => `/${p}` },
      },
      { provide: AdminAuthService, useValue: { isAdmin: () => admin } },
      { provide: SeoTitleStrategy, useValue: { setPageTitle: () => {} } },
    ],
  });
  TestBed.inject(TranslateService).use('en');
  const fixture = TestBed.createComponent(TextComponent);
  fixture.detectChanges();
  return fixture;
}

describe('TextComponent', () => {
  it('shows the title and the fixed byline', () => {
    const el = setup('on-images', essay).nativeElement as HTMLElement;
    expect(el.querySelector('.text-heading')?.textContent).toContain('On Images');
    expect(el.querySelector('.text-byline')?.textContent).toContain('Juanma Moreno Sánchez');
  });

  it('renders the body as paragraphs', () => {
    const el = setup('on-images', essay).nativeElement as HTMLElement;
    expect(el.querySelectorAll('.text-body p').length).toBe(2);
  });

  it('turns a [n] marker into a link down to the matching footnote', () => {
    const el = setup('on-images', essay).nativeElement as HTMLElement;
    const ref = el.querySelector<HTMLAnchorElement>('.text-ref a');
    expect(ref?.textContent?.trim()).toBe('1');
    expect(ref?.getAttribute('href')).toBe('#fn-1');
    expect(el.querySelector('#fn-1')?.textContent).toContain('The first note.');
  });

  it('makes a footnote with a link open in a new tab', () => {
    const el = setup('on-images', essay).nativeElement as HTMLElement;
    const link = el.querySelector<HTMLAnchorElement>('#fn-1 a');
    expect(link?.getAttribute('href')).toBe('https://example.com/source');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toContain('noopener');
    expect(link?.textContent).toContain('The first note.');
  });

  it('sets a painting into the body as a captioned figure linking to it', () => {
    const illustrated: PublishedText = {
      slug: 'with-a-painting',
      author: 'Juanma Moreno Sánchez',
      sourceLang: 'en',
      versions: [
        { lang: 'en', title: 'With a painting', body: 'Before.\n\n[[197]]\n\nAfter.', footnotes: [] },
      ],
    };
    const el = setup('with-a-painting', illustrated).nativeElement as HTMLElement;

    const figure = el.querySelector('.text-figure');
    expect(figure).not.toBeNull();
    expect(figure?.querySelector('img')?.getAttribute('src')).toBe('https://cdn.test/197.jpg');
    expect(figure?.querySelector('a')?.getAttribute('href')).toContain('artwork/197');
    expect(figure?.querySelector('figcaption')?.textContent).toContain('Umbral');
    // The two prose paragraphs are still there, around the figure.
    expect(el.querySelectorAll('.text-body p').length).toBe(2);
  });

  it('leaves out an illustration whose number names no painting', () => {
    const illustrated: PublishedText = {
      slug: 'bad-number',
      author: 'Juanma Moreno Sánchez',
      sourceLang: 'en',
      versions: [{ lang: 'en', title: 'Bad number', body: 'Text.\n\n[[999]]', footnotes: [] }],
    };
    const el = setup('bad-number', illustrated).nativeElement as HTMLElement;
    expect(el.querySelector('.text-figure')).toBeNull();
    expect(el.querySelectorAll('.text-body p').length).toBe(1);
  });

  it('says so when there is no text at the address', () => {
    const el = setup('gone', undefined).nativeElement as HTMLElement;
    expect(el.querySelector('.text-missing')).not.toBeNull();
    expect(el.querySelector('.text-heading')).toBeNull();
  });
});
