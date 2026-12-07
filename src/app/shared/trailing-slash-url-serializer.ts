import { DefaultUrlSerializer, UrlSerializer, UrlTree } from '@angular/router';

/** Splits a url into its path and whatever follows (query and/or fragment). */
function splitPath(url: string): [string, string] {
  const at = url.search(/[?#]/);
  return at === -1 ? [url, ''] : [url.slice(0, at), url.slice(at)];
}

/**
 * Makes the router speak GitHub Pages' trailing-slash address.
 *
 * Each page is prerendered as `<route>/index.html`, which Pages serves only at
 * the trailing-slash url and 301s the bare path to. The canonical, the sitemap
 * and the hreflang pair were all written in that slash form on purpose — but
 * `routerLink` still rendered the bare path, so a crawler following any internal
 * link met a redirect on the way to a page whose own canonical named the slash
 * form. Search Console filed every one of those bare paths as "Page with
 * redirect".
 *
 * Serializing with the slash fixes that at the single point every link passes
 * through: the href a crawler reads, and the address bar a reader lands on, now
 * match the canonical. The bare path is still accepted on parse, so an old link
 * or a typed address still resolves.
 */
export class TrailingSlashUrlSerializer implements UrlSerializer {
  private readonly base = new DefaultUrlSerializer();

  parse(url: string): UrlTree {
    const [path, rest] = splitPath(url);
    const bare = path.replace(/\/+$/, '') || '/';
    return this.base.parse(bare + rest);
  }

  serialize(tree: UrlTree): string {
    const url = this.base.serialize(tree);
    const [path, rest] = splitPath(url);
    if (path === '/' || path.endsWith('/')) return url;
    return `${path}/${rest}`;
  }
}
