import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PublishedText } from '@domain/texts/text.entity';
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
      footnotes: ['The first note.'],
    },
    { lang: 'es', title: 'Sobre las imágenes', body: 'Una afirmación.', footnotes: ['La nota.'] },
  ],
};

function setup(
  slug: string,
  found: PublishedText | undefined,
  admin = false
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

  it('says so when there is no text at the address', () => {
    const el = setup('gone', undefined).nativeElement as HTMLElement;
    expect(el.querySelector('.text-missing')).not.toBeNull();
    expect(el.querySelector('.text-heading')).toBeNull();
  });
});
