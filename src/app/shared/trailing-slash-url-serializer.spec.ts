import { TrailingSlashUrlSerializer } from './trailing-slash-url-serializer';

describe('TrailingSlashUrlSerializer', () => {
  const s = new TrailingSlashUrlSerializer();
  const round = (url: string) => s.serialize(s.parse(url));

  it('gives a page its trailing slash — the address Pages serves without a 301', () => {
    expect(round('/es/artwork/74')).toBe('/es/artwork/74/');
    expect(round('/artwork/74')).toBe('/artwork/74/');
    expect(round('/es')).toBe('/es/');
  });

  it('leaves the root as it is', () => {
    expect(round('/')).toBe('/');
  });

  it('puts the slash before a query or a fragment, not after it', () => {
    expect(round('/artworks?years=2020')).toBe('/artworks/?years=2020');
    expect(round('/es/texts/castigos#fn-1')).toBe('/es/texts/castigos/#fn-1');
  });

  it('accepts a bare path on the way in, so an old link still resolves', () => {
    expect(round('/es/about')).toBe(round('/es/about/'));
  });
});
