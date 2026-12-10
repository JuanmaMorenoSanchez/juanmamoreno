import { artworkTokenIdFrom, externalizeLinks, isExternalLink } from './artwork-link';

describe('recognising a link to one of the artist"s own paintings', () => {
  it('reads the token id out of the address the essays actually use', () => {
    expect(artworkTokenIdFrom('https://www.juanmamoreno.com/artwork/134')).toBe('134');
  });

  it('accepts the address without the www', () => {
    expect(artworkTokenIdFrom('https://juanmamoreno.com/artwork/21')).toBe('21');
  });

  it('accepts the Spanish page, which is the same painting', () => {
    expect(artworkTokenIdFrom('https://www.juanmamoreno.com/es/artwork/58')).toBe('58');
  });

  it('accepts a relative link, since only our own pages are written that way', () => {
    expect(artworkTokenIdFrom('/artwork/7')).toBe('7');
    expect(artworkTokenIdFrom('/es/artwork/7')).toBe('7');
  });

  it('does not mind a trailing slash, which is how the pages are served', () => {
    expect(artworkTokenIdFrom('https://juanmamoreno.com/artwork/134/')).toBe('134');
  });

  it('ignores a query or a fragment hanging off the end', () => {
    expect(artworkTokenIdFrom('/artwork/134?from=essay')).toBe('134');
    expect(artworkTokenIdFrom('/artwork/134#detail')).toBe('134');
  });

  it('says nothing about a link to somebody else', () => {
    expect(artworkTokenIdFrom('https://www.museoreinasofia.es/artwork/134')).toBeNull();
    expect(artworkTokenIdFrom('https://en.wikipedia.org/wiki/Berlin_Street_Scene')).toBeNull();
  });

  it('is not fooled by our name appearing inside another host', () => {
    expect(artworkTokenIdFrom('https://juanmamoreno.com.evil.test/artwork/1')).toBeNull();
    expect(artworkTokenIdFrom('https://notjuanmamoreno.com/artwork/1')).toBeNull();
  });

  it('says nothing about our own pages that are not paintings', () => {
    expect(artworkTokenIdFrom('https://juanmamoreno.com/about')).toBeNull();
    expect(artworkTokenIdFrom('https://juanmamoreno.com/artworks')).toBeNull();
    expect(artworkTokenIdFrom('/artwork/not-a-number')).toBeNull();
  });

  it('ignores anything that is not an http link at all', () => {
    expect(artworkTokenIdFrom('mailto:someone@example.com')).toBeNull();
    expect(artworkTokenIdFrom('javascript:alert(1)')).toBeNull();
    expect(artworkTokenIdFrom('')).toBeNull();
    expect(artworkTokenIdFrom('not a url')).toBeNull();
  });
});

describe('telling a link that leaves the site from one that does not', () => {
  it('calls another host external', () => {
    expect(isExternalLink('https://en.wikipedia.org/wiki/Blue')).toBe(true);
    expect(isExternalLink('http://galeriazunino.com/')).toBe(true);
  });

  it('does not call our own pages external, however they are spelled', () => {
    expect(isExternalLink('/about')).toBe(false);
    expect(isExternalLink('#fn-1')).toBe(false);
    expect(isExternalLink('https://juanmamoreno.com/artwork/134')).toBe(false);
    expect(isExternalLink('https://www.juanmamoreno.com/es/about')).toBe(false);
  });

  it('leaves mailto and the like to the browser', () => {
    expect(isExternalLink('mailto:someone@example.com')).toBe(false);
    expect(isExternalLink('')).toBe(false);
    expect(isExternalLink('not a url')).toBe(false);
  });
});

describe('opening essay citations that leave the site in a new tab', () => {
  it('adds target and rel to an external link, and leaves our own alone', () => {
    const html =
      '<p>Compare <a href="https://www.juanmamoreno.com/artwork/134">the other one</a> ' +
      'and <a href="https://en.wikipedia.org/wiki/Blue">blue</a>.</p>';
    const out = externalizeLinks(html);

    expect(out).toContain(
      '<a href="https://en.wikipedia.org/wiki/Blue" target="_blank" rel="noopener noreferrer">'
    );
    expect(out).toContain('<a href="https://www.juanmamoreno.com/artwork/134">');
  });

  it('does not double up when a target is already set', () => {
    const html = `<a href='https://x.test/' target='_blank'>x</a>`;
    expect(externalizeLinks(html)).toBe(html);
  });
});
