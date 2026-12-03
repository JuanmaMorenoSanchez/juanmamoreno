import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { PublishedText } from '@domain/texts/text.entity';
import { AdminAuthService } from '@shared/services/admin-auth.service';
import { LanguageUrlService } from '@shared/services/language-url.service';
import { TextsService } from '@shared/services/texts.service';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import testProviders from '../../../test-providers';
import { TextsComponent } from './texts.component';

const essay: PublishedText = {
  slug: 'on-images',
  author: 'Juanma Moreno Sánchez',
  sourceLang: 'en',
  versions: [{ lang: 'en', title: 'On Images', body: 'Body.', footnotes: [] }],
};

function setup(texts: PublishedText[], admin = false): ComponentFixture<TextsComponent> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [TextsComponent],
    providers: [
      ...testProviders,
      provideRouter([]),
      provideTranslateService(),
      { provide: TextsService, useValue: { refresh: () => Promise.resolve(), texts: () => texts } },
      {
        provide: LanguageUrlService,
        useValue: { contentLanguage: () => 'en', link: (p = '') => `/${p}` },
      },
      { provide: AdminAuthService, useValue: { isAdmin: () => admin } },
      { provide: MatDialog, useValue: { open: () => ({}) } },
    ],
  });
  TestBed.inject(TranslateService).use('en');
  const fixture = TestBed.createComponent(TextsComponent);
  fixture.detectChanges();
  return fixture;
}

describe('TextsComponent', () => {
  it('lists one entry per text, with a title and a preview, each linking to its page', () => {
    const el = setup([essay]).nativeElement as HTMLElement;
    const link = el.querySelector<HTMLAnchorElement>('.text-entry .text-title a');
    expect(el.querySelectorAll('.text-entry').length).toBe(1);
    expect(link?.textContent).toContain('On Images');
    expect(link?.getAttribute('href')).toBe('/texts/on-images');
    expect(el.querySelector('.text-entry .text-preview')?.textContent).toContain('Body.');
  });

  it('shows nothing — no message — when there are no texts yet', () => {
    const el = setup([]).nativeElement as HTMLElement;
    expect(el.querySelectorAll('.text-entry').length).toBe(0);
    expect(el.querySelector('.texts-empty')).toBeNull();
  });

  it('offers the write button only to the admin', () => {
    expect(
      (setup([essay], false).nativeElement as HTMLElement).querySelector('.texts-write')
    ).toBeNull();
    expect(
      (setup([essay], true).nativeElement as HTMLElement).querySelector('.texts-write')
    ).not.toBeNull();
  });
});
