import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterStateSnapshot } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { SeoTitleStrategy } from './seo-title.strategy';

// This produces the canonical, the hreflang pair and the structured data on
// every one of the site's prerendered pages. The build checks the output, but
// only after prerendering all of them; these catch the same faults in a second.
describe('SeoTitleStrategy', () => {
  let strategy: SeoTitleStrategy;
  let router: Router;
  let document: Document;

  const navigateTo = async (url: string) => {
    await router.navigateByUrl(url);
    strategy.updateTitle(router.routerState.snapshot as RouterStateSnapshot);
    TestBed.tick();
  };

  const linkHref = (selector: string) =>
    document.head.querySelector<HTMLLinkElement>(selector)?.getAttribute('href');

  const jsonLd = (id: string) => {
    const script = document.head.querySelector(`#${id}`);
    return script ? JSON.parse(script.textContent ?? '{}') : null;
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideRouter([
          { path: '', children: [{ path: 'about', children: [], title: 'seo.about.title' }] },
          { path: 'es', children: [{ path: 'about', children: [], title: 'seo.about.title' }] },
        ]),
      ],
    });

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', { seo: { about: { title: 'Statement' }, default: { description: 'Contemporary art.' } } });
    translate.use('en');

    strategy = TestBed.inject(SeoTitleStrategy);
    router = TestBed.inject(Router);
    document = TestBed.inject(DOCUMENT);
    document.head.querySelectorAll('link[rel="canonical"], link[rel="alternate"], script[type="application/ld+json"]').forEach((n) => n.remove());
  });

  it('gives the page a title of its own rather than the site name alone', async () => {
    await navigateTo('/about');
    expect(document.title).toContain('Statement');
    expect(document.title).toContain('Juanma Moreno Sánchez');
  });

  // GitHub Pages serves /about/ and redirects the bare path to it, so a
  // canonical without the slash points every page at a redirect.
  it('declares a canonical that matches the address, with its trailing slash', async () => {
    await navigateTo('/about');
    expect(linkHref('link[rel="canonical"]')).toBe('https://juanmamoreno.com/about/');
  });

  it('canonicalises the Spanish page to itself, not to the English one', async () => {
    await navigateTo('/es/about');
    expect(linkHref('link[rel="canonical"]')).toBe('https://juanmamoreno.com/es/about/');
  });

  it('pairs each page with its translation in both directions', async () => {
    await navigateTo('/about');
    expect(linkHref('link[hreflang="en"]')).toBe('https://juanmamoreno.com/about/');
    expect(linkHref('link[hreflang="es"]')).toBe('https://juanmamoreno.com/es/about/');
    expect(linkHref('link[hreflang="x-default"]')).toBe('https://juanmamoreno.com/about/');

    // The Spanish page must point at the same pair, not at itself twice.
    await navigateTo('/es/about');
    expect(linkHref('link[hreflang="en"]')).toBe('https://juanmamoreno.com/about/');
    expect(linkHref('link[hreflang="es"]')).toBe('https://juanmamoreno.com/es/about/');
  });

  it('leaves exactly one canonical and one set of alternates behind', async () => {
    await navigateTo('/about');
    await navigateTo('/es/about');

    expect(document.head.querySelectorAll('link[rel="canonical"]').length).toBe(1);
    expect(document.head.querySelectorAll('link[rel="alternate"][hreflang]').length).toBe(3);
  });

  /**
   * Some paintings were photographed more than once and each photograph has its
   * own certificate, so several addresses open one page: same name, same
   * picture, same essay. Twenty-four of the hundred and eighty-six are copies in
   * that sense, and search, left to decide for itself, picked one and said so.
   */
  describe('a page that is a second photograph of a painting', () => {
    it('names the painting own page as the original', async () => {
      await navigateTo('/about');

      strategy.pointCanonicalAt('/artwork/193');

      expect(linkHref('link[rel="canonical"]')).toBe('https://juanmamoreno.com/artwork/193/');
    });

    // A canonical and an hreflang that disagree are worse than neither: the
    // pair has to move with it.
    it('pairs the languages of the original, not of itself', async () => {
      await navigateTo('/about');

      strategy.pointCanonicalAt('/artwork/193');

      expect(linkHref('link[hreflang="en"]')).toBe('https://juanmamoreno.com/artwork/193/');
      expect(linkHref('link[hreflang="es"]')).toBe('https://juanmamoreno.com/es/artwork/193/');
    });

    it('keeps the trailing slash, so the original is not itself a redirect', async () => {
      await navigateTo('/about');

      strategy.pointCanonicalAt('/es/artwork/193');

      expect(linkHref('link[rel="canonical"]')).toBe('https://juanmamoreno.com/es/artwork/193/');
    });

    it('leaves one canonical and one set of alternates behind', async () => {
      await navigateTo('/about');

      strategy.pointCanonicalAt('/artwork/193');
      strategy.pointCanonicalAt('/artwork/193');

      expect(document.head.querySelectorAll('link[rel="canonical"]').length).toBe(1);
      expect(document.head.querySelectorAll('link[rel="alternate"][hreflang]').length).toBe(3);
    });
  });

  describe('artwork structured data', () => {
    const artwork = {
      name: 'Secuestro en la rave',
      url: 'https://juanmamoreno.com/artwork/152/',
      image: 'https://example.test/152.jpg',
      description: 'A gathering in a forest clearing.',
      year: '2024',
      medium: 'Oil on canvas',
      width: '130',
      height: '130',
      unit: 'cm',
      sold: false,
      tokenId: '152',
    };

    it('describes the artwork and who made it', async () => {
      await navigateTo('/about');
      strategy.setArtworkStructuredData(artwork);

      const data = jsonLd('artwork-structured-data');
      expect(data['@type']).toBe('VisualArtwork');
      expect(data.name).toBe(artwork.name);
      expect(data.dateCreated).toBe('2024');
      expect(data.artMedium).toBe('Oil on canvas');
      expect(data.width).toEqual({ '@type': 'Distance', name: '130 cm' });
      expect(data.creator.name).toBe('Juanma Moreno Sánchez');
    });

    it('lists the painting\'s subjects as keywords, and omits them when there are none', async () => {
      await navigateTo('/about');

      strategy.setArtworkStructuredData({ ...artwork, keywords: ['a deer', 'a swimming pool'] });
      expect(jsonLd('artwork-structured-data').keywords).toBe('a deer, a swimming pool');

      strategy.setArtworkStructuredData(artwork);
      expect(jsonLd('artwork-structured-data')).not.toHaveProperty('keywords');
    });

    it('places the artwork in a trail from the home page', async () => {
      await navigateTo('/about');
      strategy.setArtworkStructuredData(artwork);

      const trail = jsonLd('breadcrumb-structured-data');
      expect(trail['@type']).toBe('BreadcrumbList');
      expect(trail.itemListElement).toHaveLength(3);
      expect(trail.itemListElement[2].name).toBe(artwork.name);
      expect(trail.itemListElement.map((item: { position: number }) => item.position)).toEqual([1, 2, 3]);
    });

    it('localises the trail for a Spanish artwork', async () => {
      await navigateTo('/es/about');
      strategy.setArtworkStructuredData({ ...artwork, url: 'https://juanmamoreno.com/es/artwork/152/' });

      const trail = jsonLd('breadcrumb-structured-data');
      expect(trail.itemListElement[0].name).toBe('Inicio');
      expect(trail.itemListElement[1].item).toContain('/es/artworks/');
    });

    // Otherwise an artwork's markup would follow the reader onto the next page.
    it('clears the artwork markup when navigating away', async () => {
      await navigateTo('/about');
      strategy.setArtworkStructuredData(artwork);
      expect(jsonLd('artwork-structured-data')).not.toBeNull();

      await navigateTo('/es/about');
      expect(document.head.querySelector('#artwork-structured-data')).toBeNull();
      expect(document.head.querySelector('#breadcrumb-structured-data')).toBeNull();
    });

    /**
     * A hundred and eighty-six pages of one painting each, with nothing tying
     * them together, are a hundred and eighty-six unrelated works by the same
     * person. The collection is addressed the same way from every one of them,
     * so that between them they describe one catalogue.
     */
    it('places the artwork in the catalogue the rest of the paintings are in', async () => {
      await navigateTo('/about');
      strategy.setArtworkStructuredData(artwork);

      const data = jsonLd('artwork-structured-data');
      expect(data.isPartOf['@type']).toBe('Collection');
      expect(data.isPartOf['@id']).toBe('https://juanmamoreno.com/artworks#catalogue');
      expect(data.isPartOf.url).toBe('https://juanmamoreno.com/artworks/');
    });

    it('names the Spanish catalogue from a Spanish artwork', async () => {
      await navigateTo('/es/about');
      strategy.setArtworkStructuredData({
        ...artwork,
        url: 'https://juanmamoreno.com/es/artwork/152/',
      });

      const data = jsonLd('artwork-structured-data');
      expect(data.isPartOf['@id']).toBe('https://juanmamoreno.com/es/artworks#catalogue');
      expect(data.isPartOf.name).toBe('Pinturas');
    });

    /**
     * On the page this is a red dot: a colour and a border radius, which says
     * nothing at all to anything reading the page as text.
     */
    it('says the painting can still be bought', async () => {
      await navigateTo('/about');
      strategy.setArtworkStructuredData(artwork);

      const data = jsonLd('artwork-structured-data');
      expect(data.offers.availability).toBe('https://schema.org/InStock');
      expect(data.offers.url).toBe(artwork.url);
    });

    it('says a sold painting has sold', async () => {
      await navigateTo('/about');
      strategy.setArtworkStructuredData({ ...artwork, sold: true });

      expect(jsonLd('artwork-structured-data').offers.availability).toBe(
        'https://schema.org/SoldOut'
      );
    });

    /**
     * A claim that a painting is his, made on his own website, is worth what
     * any such claim is worth. The same claim written into Ethereum, with the
     * address to go and read it, is one that can be followed and checked
     * without asking him — and both of these are ordinary schema.org
     * properties, so nothing has to understand a blockchain to follow them.
     */
    it('names the certificate on the chain, and where to read it', async () => {
      await navigateTo('/about');
      strategy.setArtworkStructuredData(artwork);

      const data = jsonLd('artwork-structured-data');
      expect(data.identifier).toEqual({
        '@type': 'PropertyValue',
        propertyID: 'Ethereum ERC-721',
        value: '0x6E8b1D55B3fb934149b1125964a9c01a87995548:152',
      });
      expect(data.sameAs).toBe(
        'https://etherscan.io/nft/0x6E8b1D55B3fb934149b1125964a9c01a87995548/152'
      );
    });

    /**
    * Deliberate, and the reason the offer is there at all is to carry the
    * address to ask at. What a painting costs is answered by the artist to
    * whoever asks him, and nothing here is allowed to answer it first.
    */
    it('never says what anything costs', async () => {
      await navigateTo('/about');
      strategy.setArtworkStructuredData(artwork);

      const written = JSON.stringify(jsonLd('artwork-structured-data'));
      expect(written).not.toMatch(/price/i);
      expect(written).not.toMatch(/priceCurrency|EUR/);
    });

    it('omits measurements it does not have rather than emitting empty ones', async () => {
      await navigateTo('/about');
      strategy.setArtworkStructuredData({ ...artwork, width: '', height: '', medium: '' });

      const data = jsonLd('artwork-structured-data');
      expect(data.width).toBeUndefined();
      expect(data.artMedium).toBeUndefined();
      expect(data.name).toBe(artwork.name);
    });
  });
});
