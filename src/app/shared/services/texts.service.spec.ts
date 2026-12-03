import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { environment } from '@environments/environment';
import { PublishedText } from '@domain/texts/text.entity';
import { TEXTS_AT_LAST_BUILD } from '@domain/texts/texts-fallback.constants';
import testProviders from '../../../test-providers';
import { TextsService } from './texts.service';

/**
 * Reading the texts the artist wrote, and writing one.
 *
 * The build bundles an answer so the pages are whole without javascript; this
 * is the browser bringing that level and the writes behind his wallet.
 */
describe('TextsService', () => {
  let service: TextsService;
  let http: HttpTestingController;

  const text = (slug: string): PublishedText => ({
    slug,
    author: 'Juanma Moreno Sánchez',
    sourceLang: 'es',
    versions: [{ lang: 'es', title: `Título ${slug}`, body: 'Cuerpo.', footnotes: [] }],
  });

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [...testProviders, provideHttpClient(), provideHttpClientTesting(), TextsService],
    });
    service = TestBed.inject(TextsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  // Let the service's chained promises settle so the reread request is issued
  // before the test asks for it.
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('loads the list once and finds a text by its slug', async () => {
    const asked = service.refresh();
    const request = http.expectOne(`${environment.backendUrl}texts`);
    expect(request.request.method).toBe('GET');
    request.flush({ success: true, data: [text('uno'), text('dos')] });
    await asked;

    expect(service.texts().map((t) => t.slug)).toEqual(['uno', 'dos']);
    expect(service.text('dos')?.slug).toBe('dos');
    expect(service.text('nope')).toBeUndefined();
  });

  it('keeps what it has when the request fails', async () => {
    const asked = service.refresh();
    http.expectOne(`${environment.backendUrl}texts`).error(new ProgressEvent('fail'));
    await asked;
    // Unchanged: the level the build bundled, whatever that is — not forced to
    // empty just because the build happened to bundle no texts.
    expect(service.texts()).toEqual([...TEXTS_AT_LAST_BUILD]);
  });

  it('posts a new text and then re-reads the list', async () => {
    const created = text('nuevo');
    const saving = service.create({ title: 'Nuevo', body: 'Cuerpo.', footnotes: [], lang: 'es' });

    const post = http.expectOne(`${environment.backendUrl}texts`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({
      title: 'Nuevo',
      body: 'Cuerpo.',
      footnotes: [],
      lang: 'es',
    });
    post.flush({ success: true, data: created });
    await tick();

    // The write re-reads rather than patching what it holds.
    http.expectOne(`${environment.backendUrl}texts`).flush({ success: true, data: [created] });

    const result = await saving;
    expect(result.slug).toBe('nuevo');
    expect(service.text('nuevo')?.slug).toBe('nuevo');
  });

  it('deletes by slug', async () => {
    const removing = service.remove('viejo');
    const del = http.expectOne(`${environment.backendUrl}texts/viejo`);
    expect(del.request.method).toBe('DELETE');
    del.flush({ success: true });
    await tick();
    http.expectOne(`${environment.backendUrl}texts`).flush({ success: true, data: [] });
    await removing;
  });
});
