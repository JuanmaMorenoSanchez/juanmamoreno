import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { PublishedText } from '@domain/texts/text.entity';
import { LanguageUrlService } from '@shared/services/language-url.service';
import { TextsService } from '@shared/services/texts.service';
import { provideTranslateService } from '@ngx-translate/core';
import testProviders from '../../../test-providers';
import { TextFormComponent } from './text-form.component';

const existing: PublishedText = {
  slug: 'kept',
  author: 'Juanma Moreno Sánchez',
  sourceLang: 'es',
  versions: [{ lang: 'es', title: 'Guardado', body: 'Cuerpo.', footnotes: ['Una nota.'] }],
};

/** The protected surface the tests drive, without reaching for `any`. */
interface FormInternals {
  ready(): boolean;
  correcting(): boolean;
  draft(): { title: string; body: string; footnotes: string[] };
  set(field: 'title' | 'body' | 'lang', value: string): void;
  setFootnote(index: number, value: string): void;
  addFootnote(): void;
  removeFootnote(index: number): void;
  save(): Promise<void>;
}

function make(
  slug: string | null,
  texts: Partial<TextsService>
): ComponentFixture<TextFormComponent> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [TextFormComponent],
    providers: [
      ...testProviders,
      provideRouter([]),
      provideTranslateService(),
      { provide: TextsService, useValue: texts },
      {
        provide: LanguageUrlService,
        useValue: { contentLanguage: () => 'es', link: (p = '') => `/${p}` },
      },
    ],
  });
  const fixture = TestBed.createComponent(TextFormComponent);
  fixture.componentRef.setInput('slug', slug);
  fixture.detectChanges();
  return fixture;
}

const form = (fixture: ComponentFixture<TextFormComponent>): FormInternals =>
  fixture.componentInstance as unknown as FormInternals;

describe('TextFormComponent', () => {
  it('needs a title and a body before it can be saved', () => {
    const comp = form(make(null, { create: vi.fn(), text: () => undefined }));
    expect(comp.ready()).toBe(false);
    comp.set('title', '  ');
    comp.set('body', 'Something.');
    expect(comp.ready()).toBe(false);
    comp.set('title', 'A title');
    expect(comp.ready()).toBe(true);
  });

  it('creates a new text with the trimmed draft and empty footnotes dropped', async () => {
    const create = vi.fn().mockResolvedValue(existing);
    const fixture = make(null, { create, text: () => undefined });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const comp = form(fixture);

    comp.set('title', '  On Images  ');
    comp.set('body', '  Body.  ');
    comp.addFootnote();
    comp.addFootnote();
    comp.setFootnote(0, '  A note.  ');
    // second footnote left blank, must be dropped
    await comp.save();

    expect(create).toHaveBeenCalledWith({
      lang: 'es',
      title: 'On Images',
      body: 'Body.',
      footnotes: ['A note.'],
    });
    expect(navigate).toHaveBeenCalledWith('/texts/kept');
  });

  it('removing a footnote drops it from the draft', () => {
    const comp = form(make(null, { create: vi.fn(), text: () => undefined }));
    comp.addFootnote();
    comp.addFootnote();
    expect(comp.draft().footnotes.length).toBe(2);
    comp.removeFootnote(0);
    expect(comp.draft().footnotes.length).toBe(1);
  });

  it('prefills from an existing text and updates it in place', async () => {
    const update = vi.fn().mockResolvedValue(existing);
    const comp = form(make('kept', { update, text: () => existing }));
    expect(comp.draft().title).toBe('Guardado');
    expect(comp.correcting()).toBe(true);
    await comp.save();
    expect(update).toHaveBeenCalledWith('kept', {
      lang: 'es',
      title: 'Guardado',
      body: 'Cuerpo.',
      footnotes: ['Una nota.'],
    });
  });
});
